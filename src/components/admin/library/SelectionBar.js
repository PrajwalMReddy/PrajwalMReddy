import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { notify } from '../../../utils/adminDialog';
import { lookUpWord } from '../../../utils/libraryApi';
import { languageOf, tidySelection, wordToLookUp } from '../../../utils/selectedText';
import { readAloud, stopReading } from '../../../utils/readAloud';
import { translate, translatePage } from '../../../utils/translate';
import { BookIcon, CloseIcon, CopyIcon, SearchIcon, SpeakerIcon, StopIcon, TranslateIcon } from './icons';

const EDGE = 8;
const SETTLE_MS = 250; // after the keyboard or a phone's handles last moved the selection
const ROOM = 300; // enough for an answer to open into
const PHONE_MENU = 110; // the phone's own menu and the selection's handles, beside the text
const TAP_MS = 1000;
const TARGETS = ['en', 'kn'];
const KINDS = { noun: 'noun', 'proper noun': 'noun', verb: 'verb', adjective: 'adjective', adverb: 'adverb', pronoun: 'pronoun' };
const FIRST_ENTRIES = 2;
const FIRST_MEANINGS = 3;

const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
const elementOf = (node) => (node?.closest ? node : node?.parentElement);

const wiktionaryPage = (word) => `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`;
const kannadaWiktionaryPage = (word) => `https://kn.wiktionary.org/wiki/${encodeURIComponent(word)}`;
const alarPage = (word) => `https://alar.ink/dictionary/kannada/english/${encodeURIComponent(word)}`;

/** A drag that ended outside the PDF selects the rest of the site too: it is cut to the page it began on. */
const keepOnPage = (selection, container) => {
    const { anchorNode, anchorOffset, focusNode } = selection;
    const range = selection.getRangeAt(0);
    if (!container.contains(anchorNode) || container.contains(focusNode)) return range;
    const words = elementOf(anchorNode).closest('.textLayer');
    if (!words) return range;
    const backwards = range.endContainer === anchorNode && range.endOffset === anchorOffset;
    selection.setBaseAndExtent(anchorNode, anchorOffset, words, backwards ? 0 : words.childNodes.length);
    return selection.isCollapsed ? null : selection.getRangeAt(0);
};

/** On a scanned page a selection made with the mouse grows to whole words: their letters' places are guesses. */
const toWholeWords = (selection) => {
    const range = selection.getRangeAt(0);
    const wordAt = (node) => (node.nodeType === Node.TEXT_NODE ? node.parentElement.closest('.textLayer.is-scanned > span') : null);
    const first = wordAt(range.startContainer);
    const last = wordAt(range.endContainer);
    const start = first && range.startOffset < first.textContent.trimEnd().length ? 0 : range.startOffset;
    const end = last && range.endOffset > 0 ? last.textContent.trimEnd().length : range.endOffset;
    if (start === range.startOffset && end === range.endOffset) return;
    const backwards = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset;
    const ends = [[range.startContainer, start], [range.endContainer, end]];
    const [from, to] = backwards ? ends.reverse() : ends;
    selection.setBaseAndExtent(...from, ...to);
};

/** Entries that are in English, put in Kannada. */
const translateEntries = async (entries, signal) => {
    const lines = entries.flatMap((entry) => entry.meanings.map((meaning) => meaning.replace(/\n/g, ' ')));
    if (!lines.length) return entries;
    let translated = (await translate(lines.join('\n'), 'kn', signal)).split('\n').map((line) => line.trim());
    if (translated.length !== lines.length) translated = await Promise.all(lines.map((line) => translate(line, 'kn', signal)));
    let at = 0;
    return entries.map((entry) => {
        const meanings = translated.slice(at, at + entry.meanings.length);
        at += entry.meanings.length;
        return { ...entry, meanings: [...new Set(meanings)] };
    });
};

/**
 * The bar beside text selected in a PDF: its meaning, translation, reading aloud, copying and searching.
 * On touch screens it stays at the bottom of the view, away from the phone's own menu beside the text.
 * Answers open in the bar itself. containerRef is the viewer's scroller.
 */
const SelectionBar = ({ containerRef }) => {
    const { t, language } = useContent();
    const [selected, setSelected] = useState(null); // { text, page }
    const [panel, setPanel] = useState(null); // { kind: 'meaning' | 'translate', status, target, answer }
    const [reading, setReading] = useState(null); // 'selected' | 'answer'
    const popupRef = useRef(null);
    const rangeRef = useRef(null);
    const sideRef = useRef('bottom'); // of the view, on touch screens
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
        const bar = popup.querySelector('.library-selection-bar').offsetHeight + EDGE;
        const touch = isTouch();
        popup.classList.toggle('is-docked', touch);
        if (touch) {
            const side = sideRef.current;
            popup.classList.remove('is-away');
            popup.classList.toggle('is-over', side === 'bottom');
            popup.style.setProperty('--room', `${Math.floor(box.height * 0.5 - bar)}px`);
            popup.style.left = '';
            popup.style.top = side === 'top' ? `${EDGE}px` : 'auto';
            popup.style.bottom = side === 'top' ? 'auto' : `${EDGE}px`;
            return;
        }
        const top = text.top - box.top;
        const bottom = text.bottom - box.top;
        // Scrolled out of view, or its page is no longer drawn
        const gone = bottom <= 0 || top >= box.height || !text.width;
        popup.classList.toggle('is-away', gone);
        if (gone) return;

        const above = top - EDGE;
        const below = box.height - bottom - EDGE;
        const over = below < ROOM && above > below;
        const docked = Math.max(above, below) < bar + 120; // the selection fills the view
        const room = docked ? box.height * 0.6 : over ? above : below;
        popup.classList.toggle('is-over', over || docked);
        popup.style.setProperty('--room', `${Math.floor(room - bar - EDGE)}px`);
        popup.style.top = over || docked ? 'auto' : `${bottom + EDGE}px`;
        popup.style.bottom = docked ? `${EDGE}px` : over ? `${box.height - top + EDGE}px` : 'auto';
        const middle = (Math.max(text.left, box.left) + Math.min(text.right, box.right)) / 2 - box.left;
        const left = Math.min(middle - popup.offsetWidth / 2, box.width - popup.offsetWidth - EDGE);
        popup.style.left = `${Math.max(EDGE, left)}px`;
    }, [containerRef]);

    // The bar goes to the top only when the text is where it would be at the bottom, and there is room above it
    const chooseSide = useCallback(() => {
        const box = containerRef.current.getBoundingClientRect();
        const text = rangeRef.current.getBoundingClientRect();
        const bar = (popupRef.current?.offsetHeight || 60) + EDGE * 2;
        sideRef.current = box.bottom - text.bottom < bar + EDGE && text.top - box.top > bar + PHONE_MENU ? 'top' : 'bottom';
    }, [containerRef]);

    useEffect(() => {
        const container = containerRef.current;
        let timer = null;
        let dragging = false;
        let pressedBar = 0;
        const read = () => {
            const selection = window.getSelection();
            // A click or a selection inside the bar's own answer leaves everything as it is
            if (popupRef.current?.contains(selection.anchorNode)) return;
            // Phones drop the selection when one of the bar's buttons is pressed
            if (selection.isCollapsed && rangeRef.current && Date.now() - pressedBar < TAP_MS) return;
            const range = selection.rangeCount && !selection.isCollapsed ? keepOnPage(selection, container) : null;
            const text = range && container.contains(range.commonAncestorContainer) ? tidySelection(selection.toString()) : '';
            if (!text) return close();
            const start = range.startContainer;
            const page = Number(elementOf(start)?.closest('.page')?.dataset.pageNumber) || null;
            rangeRef.current = range.cloneRange();
            if (!popupRef.current?.querySelector('.library-selection-panel')) chooseSide();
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
            if (popupRef.current?.contains(e.target)) pressedBar = Date.now();
        };
        const onUp = () => {
            if (dragging) {
                // After pdf.js has put its own elements back
                clearTimeout(timer);
                timer = setTimeout(() => {
                    const selection = window.getSelection();
                    if (!selection.isCollapsed && container.contains(selection.anchorNode)) toWholeWords(selection);
                    read();
                }, 0);
            }
            dragging = false;
        };
        const onClick = () => {
            if (rangeRef.current && window.getSelection().isCollapsed) close();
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
        container.addEventListener('click', onClick);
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
            container.removeEventListener('click', onClick);
            container.removeEventListener('scroll', place);
            resize.disconnect();
            close();
        };
    }, [containerRef, close, place, chooseSide]);

    useLayoutEffect(place, [place, selected, panel, reading]);

    // An answer opening over the text moves the page, so that both can be read
    const panelStatus = panel?.status;
    useEffect(() => {
        if (!panelStatus || panelStatus === 'loading' || !isTouch() || !rangeRef.current || !popupRef.current) return;
        const text = rangeRef.current.getBoundingClientRect();
        const popup = popupRef.current.getBoundingClientRect();
        const box = containerRef.current.getBoundingClientRect();
        const covered = sideRef.current === 'top' ? text.top - popup.bottom - EDGE : text.bottom - popup.top + EDGE;
        const move = sideRef.current === 'top' ? Math.min(0, covered) : Math.max(0, Math.min(covered, text.top - box.top - EDGE));
        if (move) containerRef.current.scrollBy({ top: move, behavior: 'smooth' });
    }, [containerRef, panelStatus]);

    if (!selected) return null;
    const { text } = selected;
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
    const otherLanguage = languageOf(text) === 'kn' ? 'en' : 'kn';
    const inSiteLanguage = languageOf(text) === language;
    // Answers are in the site's language. Dictionaries list rare meanings too, so a plain translation comes first
    const showMeaning = () => ask({ kind: 'meaning' }, async (signal) => {
        const inKannada = async () => {
            const { entries: all } = await lookUpWord(word, 'kn', signal);
            return { entries: all.some((entry) => entry.source !== 'kn-wiktionary') ? await translateEntries(all, signal) : all };
        };
        const [found, translated] = await Promise.allSettled([
            language === 'kn' ? inKannada() : lookUpWord(word, 'en', signal),
            inSiteLanguage ? '' : translate(word, language, signal),
        ]);
        const translation = translated.status === 'fulfilled' && translated.value.toLowerCase() !== word.toLowerCase() ? translated.value : '';
        if (found.status === 'rejected' && !translation) throw found.reason;
        return { translation, entries: found.value?.entries || [], failed: found.status === 'rejected' };
    });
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

    const actions = [
        word && ['meaning', BookIcon, showMeaning, panel?.kind === 'meaning'],
        ['translate', TranslateIcon, () => showTranslation(inSiteLanguage ? otherLanguage : language), panel?.kind === 'translate'],
        [reading === 'selected' ? 'stop' : 'read', reading === 'selected' ? StopIcon : SpeakerIcon, () => toggleReading('selected', text)],
        ['copy', CopyIcon, () => copy(text)],
    ].filter(Boolean);

    const answer = panel?.status === 'ready' ? panel.answer : null;
    const entries = panel?.kind === 'meaning' && answer ? answer.entries : [];
    const shown = panel?.all ? entries : entries.slice(0, FIRST_ENTRIES).map((entry) => ({ ...entry, meanings: entry.meanings.slice(0, FIRST_MEANINGS) }));
    const about = ({ kind, language: from, note, source }) => {
        const known = KINDS[kind.toLowerCase()];
        if (language === 'kn') return source === 'kn-wiktionary' ? kind : known && t(`admin.library.selection.kinds.${known}`);
        return [kind.toLowerCase(), !['English', 'Kannada'].includes(from) && from, note].filter(Boolean).join(' · ');
    };
    const hasMore = !panel?.all && (entries.length > shown.length || shown.some((entry, n) => entry.meanings.length < entries[n].meanings.length));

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

                    {answer && panel.kind === 'meaning' && answer.translation && (
                        <p className="library-selection-translation" lang={language}>{answer.translation}</p>
                    )}
                    {answer && panel.kind === 'meaning' && !entries.length && (
                        <p className="library-selection-quiet">{t(`admin.library.selection.${answer.failed ? 'meaningFailed' : 'noMeaning'}`)}</p>
                    )}
                    {entries.length > 0 && (
                        <>
                            {shown.map((entry, n) => (
                                <section key={n} lang={language}>
                                    <h4>
                                        {(entry.word !== shown[n - 1]?.word) && entry.word.toLowerCase() !== word.toLowerCase() && <strong>{entry.word}</strong>}
                                        <span>{about(entry)}</span>
                                    </h4>
                                    <ol>{entry.meanings.map((meaning) => <li key={meaning}>{meaning}</li>)}</ol>
                                </section>
                            ))}
                            {hasMore && (
                                <button type="button" className="library-selection-more" onClick={() => setPanel({ ...panel, all: true })}>
                                    {t('admin.library.selection.moreMeanings')}
                                </button>
                            )}
                            <div className="library-selection-foot">
                                <span>
                                    {[...new Map(entries.map((entry) => [entry.source, entry.word]))].map(([source, listed]) => (
                                        <a key={source} href={(source === 'alar' ? alarPage : source === 'kn-wiktionary' ? kannadaWiktionaryPage : wiktionaryPage)(listed)} target="_blank" rel="noopener noreferrer">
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
