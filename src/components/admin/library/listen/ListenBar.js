import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { confirmAction, notify } from '../../../../utils/adminDialog';
import { SPEEDS, createBookPlayer } from '../../../../utils/bookPlayer';
import { isComputer } from '../../../../utils/listeningApi';
import LoadError from '../../../LoadError';
import { useListening } from './useListening';
import { Back15Icon, CheckIcon, CloseIcon, DeleteIcon, DownloadIcon, Forward15Icon, PauseIcon, PlayIcon } from '../icons';

/**
 * Has a PDF read aloud. visiblePage: the page on screen, if the PDF is shown. onMark(ranges) gets the sentence being
 * read (see spokenText.js), or null, and onShow(ranges, page) is asked to bring it into view.
 */
const ListenBar = ({ item, visiblePage, onMark, onShow, onClose }) => {
    const { t, formatNumber } = useContent();
    const listening = useListening(item);
    const { info, making, saved, saving } = listening;
    const [state, setState] = useState(null);
    const [busy, setBusy] = useState(false);
    const player = useRef(null);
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

    const text = (key, values) => t(`admin.library.listen.${key}`, values);
    const attempt = async (task, problem = 'changeFailed') => {
        setBusy(true);
        try {
            await task();
        } catch (error) {
            console.error('Listening:', error);
            notify(text(problem), { type: 'error' });
        }
        setBusy(false);
    };

    const removeAll = async () => {
        if (!(await confirmAction(text('removeConfirm'), { itemName: item.name }))) return;
        player.current.pause();
        await attempt(listening.remove);
    };

    const removeHere = async () => {
        if (await confirmAction(text('removeHereConfirm'), { itemName: item.name })) await attempt(listening.removeHere);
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
                    <button type="button" className="library-btn library-btn-primary" disabled={busy} onClick={() => attempt(() => listening.prepare(info.place ? undefined : visiblePage || 1))}>{text('prepare')}</button>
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
        if (!info.needed) return text('ready', { time: duration(ready.time) });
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
        attempt(() => listening.prepare(visiblePage));
    };

    const link = (label, onClick) => <button type="button" className="library-listen-link" disabled={busy} onClick={onClick}>{label}</button>;
    /** A button with its words where there is room for them */
    const action = (Icon, label, onClick, props) => (
        <button type="button" className="library-listen-action" onClick={onClick} title={label} aria-label={label} {...props}><Icon /><span>{label}</span></button>
    );
    const canPlayHere = elsewhere && seconds.get(visiblePage) > 0;
    const canPrepareHere = elsewhere && !seconds.has(visiblePage) && !listening.offline;
    const canPrepareMore = !isDone && !info.wanted && !listening.offline;
    const showProgress = info.wanted && (canStart || canStop || (!isDone && !isSaved));

    return (
        <section className="library-listen" aria-label={text('title')}>
            <div className="library-listen-row library-listen-player">
                <div className="library-control-group">
                    <button type="button" className="library-icon-btn" disabled={!canPlay} onClick={() => player.current.back()} title={text('back')} aria-label={text('back')}><Back15Icon /></button>
                    <button type="button" className="library-icon-btn library-listen-play" disabled={!canPlay} onClick={() => { player.current.toggle(); if (!state.playing) onShow?.(mark, page); }} title={text(state?.playing ? 'pause' : 'play')} aria-label={text(state?.playing ? 'pause' : 'play')}>
                        {state?.playing ? <PauseIcon /> : <PlayIcon />}
                    </button>
                    <button type="button" className="library-icon-btn" disabled={!canPlay} onClick={() => player.current.forward()} title={text('forward')} aria-label={text('forward')}><Forward15Icon /></button>
                </div>
                <div className="library-listen-place">
                    {onShow && elsewhere
                        ? <button type="button" className="library-listen-link" onClick={() => onShow(mark, page)} title={text('showPlace')}>{status()}</button>
                        : status()}
                </div>
                <div className="library-listen-notes">
                    {isDone && <span>{text('left', { time: duration(ready.time) })}</span>}
                    {saving !== null && <span role="status">{text('saving', { n: formatNumber(Math.round(saving * 100)) })}</span>}
                    {saving === null && savedTime > 0 && <span>{text('savedHere', { time: duration(savedTime) })}</span>}
                    {showProgress && <span role="status">{progress()}</span>}
                    {showProgress && canStart && link(text(making ? 'tryAgain' : 'prepareHere'), () => attempt(() => listening.prepare()))}
                    {showProgress && !canStart && canStop && link(text('stop'), () => attempt(listening.stop))}
                    {canPrepareMore && link(text('prepareRest'), () => attempt(() => listening.prepare()))}
                    {canPlayHere && link(text('fromPage', { n: formatNumber(visiblePage) }), () => player.current.playFrom(visiblePage))}
                    {canPrepareHere && link(text('prepareFrom', { n: formatNumber(visiblePage) }), prepareFrom)}
                </div>
                {saved
                    ? action(CheckIcon, text('removeHere'), removeHere, { disabled: busy })
                    : action(DownloadIcon, text('saveHere'), () => attempt(listening.saveHere, 'saveFailed'), { disabled: busy || !made || saving !== null })}
                {!listening.offline && action(DeleteIcon, text('remove'), removeAll, { disabled: busy })}
                <select className="library-listen-speed" value={state?.speed || 1} onChange={(e) => player.current.setSpeed(Number(e.target.value))} title={text('speed')} aria-label={text('speed')}>
                    {SPEEDS.map((speed) => <option key={speed} value={speed}>{formatNumber(speed)}×</option>)}
                </select>
                {close}
            </div>
        </section>
    );
};

export default ListenBar;
