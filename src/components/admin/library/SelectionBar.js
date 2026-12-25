import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { notify } from '../../../utils/adminDialog';
import { lookUpWord, saveNote } from '../../../utils/libraryApi';
import { languageOf, quoteNote, tidySelection, wordToLookUp } from '../../../utils/selectedText';
import { readAloud, stopReading } from '../../../utils/readAloud';
import { translate, translatePage } from '../../../utils/translate';
import { BookIcon, CloseIcon, CopyIcon, NoteIcon, SearchIcon, SpeakerIcon, StopIcon, TranslateIcon } from './icons';

const EDGE = 8;
const SETTLE_MS = 250; // after the keyboard or a phone's handles last moved the selection
const ROOM = 300; // enough for an answer to open into
const TARGETS = ['en', 'kn'];

const wiktionaryPage = (word) => `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`;
const alarPage = (word) => `https://alar.ink/dictionary/kannada/english/${encodeURIComponent(word)}`;

/** A drag that ended outside the PDF selects the rest of the site too: it is cut to the page it began on. */
const keepOnPage = (selection, container) => {
    const { anchorNode, anchorOffset, focusNode } = selection;
    const range = selection.getRangeAt(0);
    if (!container.contains(anchorNode) || container.contains(focusNode)) return range;
    const words = (anchorNode.closest ? anchorNode : anchorNode.parentElement).closest('.textLayer');
    if (!words) return range;
    const backwards = range.endContainer === anchorNode && range.endOffset === anchorOffset;
    selection.setBaseAndExtent(anchorNode, anchorOffset, words, backwards ? 0 : words.childNodes.length);
    return selection.isCollapsed ? null : selection.getRangeAt(0);
};

/**
 * The bar beside text selected in a PDF: its meaning, translation, reading aloud, copying, saving
 * to a note and searching. Answers open in the bar itself. containerRef is the viewer's scroller.
 */
const SelectionBar = ({ containerRef, file }) => {
    const { t, formatNumber } = useContent();
    const [selected, setSelected] = useState(null); // { text, page }
    const [panel, setPanel] = useState(null); // { kind: 'meaning' | 'translate', status, target, answer }
    const [reading, setReading] = useState(null); // 'selected' | 'answer'
    const popupRef = useRef(null);
    const rangeRef = useRef(null);
    const asking = useRef(null);

    const close = useCallback(() => {
        asking.current?.abort();
        stopReading();
        rangeRef.current = null;
        setReading(null);
        setPanel(null);
        setSelected(null);
    }, []);

    const place = useCallback(() => {
        const popup = popupRef.current;
        const range = rangeRef.current;
        const stage = containerRef.current?.parentElement;
        if (!popup || !range || !stage) return;
        const box = stage.getBoundingClientRect();
        const text = range.getBoundingClientRect();
        const top = text.top - box.top;
        const bottom = text.bottom - box.top;
        // Scrolled out of view, or its page is no longer drawn
        const gone = bottom <= 0 || top >= box.height || !text.width;
        popup.classList.toggle('is-away', gone);
        if (gone) return;

        const phone = window.matchMedia('(pointer: coarse)').matches; // its handles hang below the text
        const gap = phone ? 28 : EDGE;
        const above = top - EDGE;
        const below = box.height - bottom - gap;
        const barHeight = popup.querySelector('.library-selection-bar').offsetHeight + EDGE;
        const over = below < ROOM && above > below;
        const docked = Math.max(above, below) < barHeight + 120; // the selection fills the view
        const room = docked ? box.height * 0.6 : over ? above : below;
        popup.classList.toggle('is-over', over || docked);
        popup.style.setProperty('--room', `${Math.floor(room - barHeight - EDGE)}px`);
        popup.style.top = over || docked ? 'auto' : `${bottom + gap}px`;
        popup.style.bottom = docked ? `${EDGE}px` : over ? `${box.height - top + EDGE}px` : 'auto';
        const middle = (Math.max(text.left, box.left) + Math.min(text.right, box.right)) / 2 - box.left;
        const left = Math.min(middle - popup.offsetWidth / 2, box.width - popup.offsetWidth - EDGE);
        popup.style.left = `${Math.max(EDGE, left)}px`;
    }, [containerRef]);

    useEffect(() => {
        const container = containerRef.current;
        let timer = null;
        let dragging = false;
        const read = () => {
            const selection = window.getSelection();
            // A click or a selection inside the bar's own answer leaves everything as it is
            if (popupRef.current?.contains(selection.anchorNode)) return;
            const range = selection.rangeCount && !selection.isCollapsed ? keepOnPage(selection, container) : null;
            const text = range && container.contains(range.commonAncestorContainer) ? tidySelection(selection.toString()) : '';
            if (!text) return close();
            const start = range.startContainer;
            const page = Number((start.closest ? start : start.parentElement)?.closest('.page')?.dataset.pageNumber) || null;
            rangeRef.current = range.cloneRange();
            setSelected((now) => {
                if (now?.text === text && now.page === page) return now;
                asking.current?.abort();
                stopReading();
                setReading(null);
                setPanel(null);
                return { text, page };
            });
        };
        const readSoon = (ms) => {
            clearTimeout(timer);
            timer = setTimeout(read, ms);
        };
        const onChange = () => !dragging && readSoon(SETTLE_MS);
        const onDown = (e) => {
            dragging = e.pointerType === 'mouse' && container.contains(e.target);
        };
        const onUp = () => {
            if (dragging) readSoon(0);
            dragging = false;
        };
        const onKeyDown = (e) => {
            if (e.key !== 'Escape' || !rangeRef.current) return;
            e.preventDefault();
            e.stopImmediatePropagation(); // Escape also leaves full screen
            window.getSelection().removeAllRanges();
            close();
        };
        document.addEventListener('selectionchange', onChange);
        document.addEventListener('pointerdown', onDown, true);
        document.addEventListener('pointerup', onUp, true);
        document.addEventListener('pointercancel', onUp, true);
        window.addEventListener('keydown', onKeyDown, true);
        container.addEventListener('scroll', place, { passive: true });
        const resize = new ResizeObserver(place);
        resize.observe(container);
        resize.observe(container.firstElementChild); // zooming
        return () => {
            clearTimeout(timer);
            document.removeEventListener('selectionchange', onChange);
            document.removeEventListener('pointerdown', onDown, true);
            document.removeEventListener('pointerup', onUp, true);
            document.removeEventListener('pointercancel', onUp, true);
            window.removeEventListener('keydown', onKeyDown, true);
            container.removeEventListener('scroll', place);
            resize.disconnect();
            close();
        };
    }, [containerRef, close, place]);

    useLayoutEffect(place, [place, selected, panel, reading]);

    if (!selected) return null;
    const { text, page } = selected;
    const word = wordToLookUp(text);

    const ask = async (next, task) => {
        asking.current?.abort();
        const abort = new AbortController();
        asking.current = abort;
        stopReading();
        setReading(null);
        setPanel({ ...next, status: 'loading' });
        try {
            const answer = await task(abort.signal);
            if (!abort.signal.aborted) setPanel({ ...next, status: 'ready', answer });
        } catch (error) {
            if (abort.signal.aborted) return;
            console.error('Lookup failed:', error);
            setPanel({ ...next, status: 'error' });
        }
    };
    const showMeaning = () => ask({ kind: 'meaning' }, (signal) => lookUpWord(word, signal));
    const showTranslation = (target) => ask({ kind: 'translate', target }, (signal) => translate(text, target, signal));

    const toggleReading = async (which, words) => {
        if (reading === which) {
            stopReading();
            setReading(null);
            return;
        }
        setReading(which);
        if (await readAloud(words, () => setReading(null))) return;
        setReading(null);
        notify(t('admin.library.selection.noVoice'), { type: 'error' });
    };

    const copy = async (words) => {
        try {
            await navigator.clipboard.writeText(words);
            notify(t('admin.library.selection.copied'));
        } catch {
            notify(t('admin.library.selection.copyFailed'), { type: 'error' });
        }
    };

    const keep = async () => {
        const source = page ? t('admin.library.selection.source', { name: file.name, page: formatNumber(page) }) : file.name;
        try {
            await saveNote(quoteNote(text, source, window.location.href.split('#')[0]));
            notify(t('admin.library.selection.noteSaved'));
        } catch {
            notify(t('admin.library.selection.noteFailed'), { type: 'error' });
        }
    };

    const actions = [
        word && ['meaning', BookIcon, showMeaning, panel?.kind === 'meaning'],
        ['translate', TranslateIcon, () => showTranslation(languageOf(text) === 'kn' ? 'en' : 'kn'), panel?.kind === 'translate'],
        [reading === 'selected' ? 'stop' : 'read', reading === 'selected' ? StopIcon : SpeakerIcon, () => toggleReading('selected', text)],
        ['copy', CopyIcon, () => copy(text)],
        ['note', NoteIcon, keep],
    ].filter(Boolean);

    const answer = panel?.status === 'ready' ? panel.answer : null;

    return (
        <div
            ref={popupRef}
            className="library-selection"
            // Pressing a button must not take the selection away
            onMouseDown={(e) => e.target.closest('button, a') && e.preventDefault()}
        >
            <div className="library-selection-bar" role="toolbar" aria-label={t('admin.library.selection.title')}>
                {actions.map(([key, Icon, onClick, open]) => (
                    <button key={key} type="button" aria-expanded={open} onClick={onClick}>
                        <Icon />
                        <span>{t(`admin.library.selection.${key}`)}</span>
                    </button>
                ))}
                <a href={`https://www.google.com/search?${new URLSearchParams({ q: text.slice(0, 1000) })}`} target="_blank" rel="noopener noreferrer">
                    <SearchIcon />
                    <span>{t('admin.library.selection.search')}</span>
                </a>
            </div>

            {panel && (
                <div className="library-selection-panel" role="region" aria-live="polite" aria-label={t(`admin.library.selection.${panel.kind}`)}>
                    <div className="library-selection-head">
                        {panel.kind === 'meaning' ? <strong>{word}</strong> : (
                            <div className="library-selection-targets" role="group" aria-label={t('admin.library.selection.translateTo')}>
                                {TARGETS.map((target) => (
                                    <button key={target} type="button" aria-pressed={panel.target === target} onClick={() => showTranslation(target)}>
                                        {t(`admin.library.selection.languages.${target}`)}
                                    </button>
                                ))}
                            </div>
                        )}
                        <button type="button" className="library-icon-btn" onClick={() => { asking.current?.abort(); setPanel(null); }} title={t('admin.library.selection.close')} aria-label={t('admin.library.selection.close')}>
                            <CloseIcon />
                        </button>
                    </div>

                    {panel.status === 'loading' && <p className="library-selection-quiet">{t('admin.library.selection.looking')}</p>}
                    {panel.status === 'error' && (
                        <p className="library-error">{t(`admin.library.selection.${panel.kind === 'meaning' ? 'meaningFailed' : 'translateFailed'}`)}</p>
                    )}
                    {panel.status === 'error' && panel.kind === 'translate' && (
                        <p><a href={translatePage(text, panel.target)} target="_blank" rel="noopener noreferrer">{t('admin.library.selection.openTranslate')}</a></p>
                    )}

                    {answer && panel.kind === 'translate' && (
                        <>
                            <p className="library-selection-translation" lang={panel.target}>{answer}</p>
                            <div className="library-selection-foot">
                                <a href={translatePage(text, panel.target)} target="_blank" rel="noopener noreferrer">Google Translate</a>
                                <span>
                                    <button type="button" className="library-icon-btn" onClick={() => toggleReading('answer', answer)} title={t(`admin.library.selection.${reading === 'answer' ? 'stop' : 'read'}`)} aria-label={t(`admin.library.selection.${reading === 'answer' ? 'stop' : 'read'}`)}>
                                        {reading === 'answer' ? <StopIcon /> : <SpeakerIcon />}
                                    </button>
                                    <button type="button" className="library-icon-btn" onClick={() => copy(answer)} title={t('admin.library.selection.copy')} aria-label={t('admin.library.selection.copy')}>
                                        <CopyIcon />
                                    </button>
                                </span>
                            </div>
                        </>
                    )}

                    {answer && panel.kind === 'meaning' && !answer.entries.length && (
                        <p className="library-selection-quiet">{t('admin.library.selection.noMeaning')}</p>
                    )}
                    {answer && panel.kind === 'meaning' && answer.entries.length > 0 && (
                        <>
                            {answer.entries.map((entry, n) => (
                                <section key={n} lang="en">
                                    <h4>
                                        {(entry.word !== answer.entries[n - 1]?.word) && entry.word.toLowerCase() !== word.toLowerCase() && <strong>{entry.word}</strong>}
                                        <span>{[entry.kind.toLowerCase(), !['English', 'Kannada'].includes(entry.language) && entry.language].filter(Boolean).join(' · ')}</span>
                                    </h4>
                                    <ol>{entry.meanings.map((meaning) => <li key={meaning}>{meaning}</li>)}</ol>
                                </section>
                            ))}
                            <div className="library-selection-foot">
                                <span>
                                    {[...new Map(answer.entries.map((entry) => [entry.source, entry.word]))].map(([source, listed]) => (
                                        <a key={source} href={source === 'alar' ? alarPage(listed) : wiktionaryPage(listed)} target="_blank" rel="noopener noreferrer">
                                            {source === 'alar' ? 'Alar' : 'Wiktionary'}
                                        </a>
                                    ))}
                                </span>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default SelectionBar;
