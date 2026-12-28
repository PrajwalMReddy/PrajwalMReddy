import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { confirmAction, notify } from '../../../../utils/adminDialog';
import { SPEEDS, createBookPlayer } from '../../../../utils/bookPlayer';
import { DEFAULT_VOICE, VOICES, isComputer } from '../../../../utils/listeningApi';
import LoadError from '../../../LoadError';
import { useListening } from './useListening';
import { Back15Icon, CheckIcon, CloseIcon, DeleteIcon, DownloadIcon, Forward15Icon, MoreIcon, PauseIcon, PlayIcon } from '../icons';

/**
 * Has a PDF read aloud. visiblePage: the page on screen, if the PDF is shown. onMark(ranges) gets the sentence being
 * read (see spokenText.js), or null, and onShow(ranges, page) is asked to bring it into view.
 */
const ListenBar = ({ item, visiblePage, onMark, onShow, onClose }) => {
    const { t, formatNumber } = useContent();
    const listening = useListening(item);
    const { info, making, saved, saving } = listening;
    const [state, setState] = useState(null);
    const [voice, setVoice] = useState(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const player = useRef(null);
    const menuRef = useRef(null);
    const latest = useRef(listening);
    latest.current = listening;

    const seconds = useMemo(() => new Map(info?.pages), [info]);
    const spoken = useMemo(() => [...seconds.values()].reduce((sum, one) => sum + one, 0), [seconds]);

    useEffect(() => {
        player.current = createBookPlayer({
            load: (page) => latest.current.load(page),
            onChange: setState,
            onPlace: (place) => latest.current.savePlace(place),
        });
        return () => {
            player.current.close();
            player.current = null;
        };
    }, []);

    const page = state?.page;
    useEffect(() => {
        if (!info) return;
        player.current.setBook({
            name: item.name,
            artist: t('admin.library.title'),
            pages: seconds,
            pageCount: info.pageCount,
        });
        player.current.setPlace(info.place || { page: visiblePage || 1, time: 0 });
    }, [info, seconds, item.name]);

    const mark = state?.mark;
    useEffect(() => { onMark?.(state?.playing ? mark : null); }, [mark, state?.playing, onMark]);
    useEffect(() => () => onMark?.(null), [onMark]);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const onPointerDown = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false);
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            setMenuOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown, true);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown, true);
        };
    }, [menuOpen]);

    const text = (key, values) => t(`admin.library.listen.${key}`, values);
    const attempt = async (task, problem = 'changeFailed') => {
        setMenuOpen(false);
        setBusy(true);
        try {
            await task();
        } catch (error) {
            console.error('Listening:', error);
            notify(text(problem), { type: 'error' });
        }
        setBusy(false);
    };

    const chosenVoice = voice || info?.voice || DEFAULT_VOICE;
    const voiceChoice = (onChoose) => (
        <label className="library-listen-voice">
            <span>{text('voice')}</span>
            <select value={chosenVoice} disabled={busy} onChange={(e) => onChoose(e.target.value)}>
                {VOICES.map((name) => <option key={name} value={name}>{text(`voices.${name}`)}</option>)}
            </select>
        </label>
    );
    const changeVoice = async (next) => {
        setMenuOpen(false);
        if (next === info.voice || !(await confirmAction(text('voiceConfirm')))) return;
        player.current.pause();
        await attempt(() => listening.prepare(next));
    };
    const removeAll = async () => {
        setMenuOpen(false);
        if (!(await confirmAction(text('removeConfirm'), { itemName: item.name }))) return;
        player.current.pause();
        await attempt(listening.remove);
    };

    const duration = (value) => {
        const minutes = Math.max(1, Math.round(value / 60));
        const hours = Math.floor(minutes / 60);
        return hours
            ? text('hoursMinutes', { h: formatNumber(hours), m: formatNumber(minutes % 60) })
            : text('minutes', { m: formatNumber(minutes) });
    };

    const close = onClose && (
        <button type="button" className="library-icon-btn library-listen-close" onClick={onClose} title={text('close')} aria-label={text('close')}><CloseIcon /></button>
    );

    if (!info) {
        return (
            <section className="library-listen" aria-label={text('title')}>
                <div className="library-listen-row">
                    <div className="library-listen-text">
                        {listening.failed
                            ? <LoadError message={text('loadFailed')} onRetry={listening.refresh} />
                            : <p role="status">{t('admin.library.loading')}</p>}
                    </div>
                    {close}
                </div>
            </section>
        );
    }

    const made = info.pages.length;
    const isDone = made > 0 && made >= info.pageCount;
    const computer = isComputer();

    if (!made && !info.wanted) {
        return (
            <section className="library-listen" aria-label={text('title')}>
                <div className="library-listen-row">
                    <p className="library-listen-text"><strong>{text('title')}</strong></p>
                    {close}
                </div>
                <p className="library-listen-note">{text(computer ? 'aboutHere' : 'aboutElsewhere')}</p>
                <div className="library-listen-row is-setup">
                    {voiceChoice(setVoice)}
                    <button type="button" className="library-btn library-btn-primary" disabled={busy} onClick={() => attempt(() => listening.prepare(chosenVoice))}>{text('prepare')}</button>
                </div>
            </section>
        );
    }

    const progress = () => {
        if (making?.phase === 'failed') return text(making.problem === 'noRoom' ? 'noRoom' : 'makeFailed');
        const count = made ? text('made', { n: formatNumber(made), total: formatNumber(info.pageCount) }) : '';
        if (making?.phase === 'voice' && making.progress < 1) return text('gettingVoice', { n: formatNumber(Math.round((making.progress || 0) * 100)) });
        if (making || info.making) {
            if (count) return `${text('preparing')} ${count}`;
            return making?.phase === 'making' ? text('preparingFirstPart', { n: formatNumber(Math.round(making.progress * 100)) }) : text('preparingFirst');
        }
        return [text(computer ? 'waitingHere' : 'waitingElsewhere'), count].filter(Boolean).join(' ');
    };
    // Once it is all there, or was stopped halfway
    const left = [...seconds].reduce((sum, [n, one]) => (n > page ? sum + one : sum), (seconds.get(page) || 0) - (state?.time || 0));
    const status = () => {
        if (state?.waiting === 'notMade') return text('pageNotMade', { n: formatNumber(page) });
        if (state?.waiting === 'loading' && state.playing) return t('admin.library.loading');
        return text('page', { n: formatNumber(page || 1) });
    };
    const canPlay = spoken > 0;
    const savedAll = saved && saved.pages.length >= made;
    const elsewhere = Boolean(visiblePage && page && visiblePage !== page);

    return (
        <section className="library-listen" aria-label={text('title')}>
            <div className="library-listen-row">
                <div className="library-control-group">
                    <button type="button" className="library-icon-btn" disabled={!canPlay} onClick={() => player.current.back()} title={text('back')} aria-label={text('back')}><Back15Icon /></button>
                    <button type="button" className="library-icon-btn library-listen-play" disabled={!canPlay} onClick={() => { player.current.toggle(); if (!state.playing) onShow?.(mark, page); }} title={text(state?.playing ? 'pause' : 'play')} aria-label={text(state?.playing ? 'pause' : 'play')}>
                        {state?.playing ? <PauseIcon /> : <PlayIcon />}
                    </button>
                    <button type="button" className="library-icon-btn" disabled={!canPlay} onClick={() => player.current.forward()} title={text('forward')} aria-label={text('forward')}><Forward15Icon /></button>
                </div>
                <div className="library-listen-text">
                    {onShow && elsewhere
                        ? <button type="button" className="library-listen-link" onClick={() => onShow(mark, page)} title={text('showPlace')}>{status()}</button>
                        : <span>{status()}</span>}
                    {isDone && <span className="library-meta">{text('left', { time: duration(left / (state?.speed || 1)) })}</span>}
                </div>
                <select className="library-listen-speed" value={state?.speed || 1} onChange={(e) => player.current.setSpeed(Number(e.target.value))} title={text('speed')} aria-label={text('speed')}>
                    {SPEEDS.map((speed) => <option key={speed} value={speed}>{formatNumber(speed)}×</option>)}
                </select>
                <div className="library-menu" ref={menuRef}>
                    <button type="button" className="library-icon-btn" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} title={t('admin.library.more')} aria-label={text('options')}><MoreIcon /></button>
                    {menuOpen && (
                        <div className="library-menu-list">
                            {!listening.offline && voiceChoice(changeVoice)}
                            {savedAll
                                ? <button type="button" disabled={busy} onClick={() => attempt(listening.removeHere)}><DeleteIcon />{text('removeHere')}</button>
                                : <button type="button" disabled={busy || !made} onClick={() => attempt(listening.saveHere, 'saveFailed')}><DownloadIcon />{text('saveHere')}</button>}
                            {!isDone && !info.wanted && !listening.offline && <button type="button" disabled={busy} onClick={() => attempt(() => listening.prepare(info.voice))}><CheckIcon />{text('prepareRest')}</button>}
                            {!listening.offline && <button type="button" className="is-danger" disabled={busy} onClick={removeAll}><DeleteIcon />{text('remove')}</button>}
                        </div>
                    )}
                </div>
                {close}
            </div>
            {saving !== null && (
                <div className="library-listen-row library-listen-note" role="status">
                    <span className="library-listen-text">{text('saving', { n: formatNumber(Math.round(saving * 100)) })}</span>
                </div>
            )}
            {saving === null && savedAll && <p className="library-listen-note">{text('savedHere')}</p>}
            {info.wanted && (
                <div className="library-listen-row library-listen-note">
                    <span className="library-listen-text" role="status">{progress()}</span>
                    {making?.phase === 'failed' || (computer && !making && !info.making)
                        ? <button type="button" className="library-listen-link" disabled={busy} onClick={() => attempt(() => listening.prepare(info.voice))}>{text(making ? 'tryAgain' : 'prepareHere')}</button>
                        : <button type="button" className="library-listen-link" disabled={busy} onClick={() => attempt(listening.stop)}>{text('stop')}</button>}
                </div>
            )}
            {elsewhere && seconds.get(visiblePage) > 0 && (
                <div className="library-listen-row library-listen-note">
                    <button type="button" className="library-listen-link" onClick={() => player.current.playFrom(visiblePage)}>{text('fromPage', { n: formatNumber(visiblePage) })}</button>
                </div>
            )}
        </section>
    );
};

export default ListenBar;
