import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { confirmAction, notify } from '../../../../utils/adminDialog';
import { SPEEDS, createBookPlayer } from '../../../../utils/bookPlayer';
import { DEFAULT_VOICE, VOICES, isComputer } from '../../../../utils/listeningApi';
import LoadError from '../../../LoadError';
import { useListening } from './useListening';
import { Back15Icon, CheckIcon, CloseIcon, DeleteIcon, DownloadIcon, Forward15Icon, HeadphonesIcon, MoreIcon, PauseIcon, PlayIcon } from '../icons';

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

    // What is kept here can be played even if it was removed elsewhere to make room
    const seconds = useMemo(() => new Map([...(saved?.pages || []), ...(info?.pages || [])]), [info, saved]);
    listening.isPlaying.current = Boolean(state?.playing);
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
    const voiceSelect = (onChoose) => (
        <select value={chosenVoice} disabled={busy} onChange={(e) => onChoose(e.target.value)} title={text('voice')} aria-label={text('voice')}>
            {VOICES.map((name) => <option key={name} value={name}>{text(`voices.${name}`)}</option>)}
        </select>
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

    const made = seconds.size;
    const computer = isComputer();
    /** How much can be played from here without a gap, and whether that is to the end of the book. pages: Map of page → seconds */
    const readyIn = (pages) => {
        let time = -(state?.time || 0);
        let next = page || 1;
        for (; pages.has(next); next++) time += pages.get(next);
        return { time: Math.max(0, time) / (state?.speed || 1), toEnd: next > info.pageCount };
    };
    const ready = readyIn(seconds);
    const isDone = made > 0 && ready.toEnd;

    if (!made && !info.wanted) {
        return (
            <section className="library-listen is-setup" aria-label={text('title')}>
                <p>{text(computer ? 'aboutHere' : 'aboutElsewhere')}</p>
                <div className="library-listen-row">
                    {voiceSelect(setVoice)}
                    <button type="button" className="library-btn library-btn-primary" disabled={busy} onClick={() => attempt(() => listening.prepare(chosenVoice, info.place ? undefined : visiblePage || 1))}>{text('prepare')}</button>
                    {close}
                </div>
            </section>
        );
    }

    const savedTime = saved ? readyIn(new Map(saved.pages)).time : 0;
    const isSaved = savedTime > 0 && savedTime >= ready.time; // said once, not twice
    const progress = () => {
        if (making?.phase === 'failed') return text(making.problem === 'noRoom' ? 'noRoom' : 'makeFailed');
        const count = ready.time && !isSaved ? text('ready', { time: duration(ready.time) }) : '';
        if (making?.phase === 'voice' && making.progress < 1) return text('gettingVoice', { n: formatNumber(Math.round((making.progress || 0) * 100)) });
        if (making || info.making) {
            if (count) return `${text('preparing')} ${count}`;
            return making?.phase === 'making' ? text('preparingFirstPart', { n: formatNumber(Math.round(making.progress * 100)) }) : text('preparingFirst');
        }
        if (!info.needed) return text('readyMore', { time: duration(ready.time) });
        return [text(computer ? 'waitingHere' : 'waitingElsewhere'), count].filter(Boolean).join(' ');
    };
    const canStart = making?.phase === 'failed' || (computer && info.needed && !making && !info.making);
    const canStop = making || info.making || info.needed;
    const status = () => {
        if (state?.waiting === 'notMade') return text('pageNotMade', { n: formatNumber(page) });
        if (state?.waiting === 'loading' && state.playing) return t('admin.library.loading');
        return text('page', { n: formatNumber(page || 1) });
    };
    const canPlay = spoken > 0;
    const elsewhere = Boolean(visiblePage && page && visiblePage !== page);
    const prepareFrom = () => {
        player.current.moveTo(visiblePage);
        attempt(() => listening.prepare(info.voice, visiblePage));
    };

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
                    {isDone && <span className="library-meta">{text('left', { time: duration(ready.time) })}</span>}
                </div>
                <select className="library-listen-speed" value={state?.speed || 1} onChange={(e) => player.current.setSpeed(Number(e.target.value))} title={text('speed')} aria-label={text('speed')}>
                    {SPEEDS.map((speed) => <option key={speed} value={speed}>{formatNumber(speed)}×</option>)}
                </select>
                <div className="library-menu" ref={menuRef}>
                    <button type="button" className="library-icon-btn" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} title={t('admin.library.more')} aria-label={text('options')}><MoreIcon /></button>
                    {menuOpen && (
                        <div className="library-menu-list">
                            {!listening.offline && <div className="library-listen-voice"><span>{text('voice')}</span>{voiceSelect(changeVoice)}</div>}
                            {elsewhere && seconds.get(visiblePage) > 0 && <button type="button" onClick={() => { setMenuOpen(false); player.current.playFrom(visiblePage); }}><PlayIcon />{text('fromPage', { n: formatNumber(visiblePage) })}</button>}
                            {elsewhere && !seconds.has(visiblePage) && !listening.offline && <button type="button" disabled={busy} onClick={prepareFrom}><HeadphonesIcon />{text('prepareFrom', { n: formatNumber(visiblePage) })}</button>}
                            {saved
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
            {saving === null && savedTime > 0 && <p className="library-listen-note">{text('savedHere', { time: duration(savedTime) })}</p>}
            {info.wanted && (canStart || canStop || (!isDone && !isSaved)) && (
                <div className="library-listen-row library-listen-note">
                    <span className="library-listen-text" role="status">{progress()}</span>
                    {canStart
                        ? <button type="button" className="library-listen-link" disabled={busy} onClick={() => attempt(() => listening.prepare(info.voice))}>{text(making ? 'tryAgain' : 'prepareHere')}</button>
                        : canStop && <button type="button" className="library-listen-link" disabled={busy} onClick={() => attempt(listening.stop)}>{text('stop')}</button>}
                </div>
            )}
        </section>
    );
};

export default ListenBar;
