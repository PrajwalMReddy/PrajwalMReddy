import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { confirmAction, notify } from '../../../../utils/adminDialog';
import { createBookPlayer } from '../../../../utils/bookPlayer';
import { isComputer } from '../../../../utils/listeningApi';
import LoadError from '../../../LoadError';
import SpeedMenu from './SpeedMenu';
import { durationText } from './duration';
import { useListening } from './useListening';
import { Back15Icon, CloseIcon, DeleteIcon, Forward15Icon, PauseIcon, PlayIcon } from '../icons';

/**
 * Has a PDF read aloud. visiblePage: the page on screen, if the PDF is shown, and pageCount how many it has. onMark(ranges) gets the sentence being
 * read (see spokenText.js), or null, and onShow(ranges, page) is asked to bring it into view. onAudio(id, has) hears whether any of it has audio.
 */
const ListenBar = ({ item, visiblePage, pageCount, onMark, onShow, onClose, onAudio }) => {
    const { t, formatNumber } = useContent();
    const listening = useListening(item);
    const { info, making, saved, saving } = listening;
    const [state, setState] = useState(null);
    const [busy, setBusy] = useState(false);
    const [startInput, setStartInput] = useState(null); // the page to begin with, once typed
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

    const hasAudio = info && !listening.offline ? info.pages.some(([, length]) => length > 0) : null; // null: not known
    useEffect(() => { if (hasAudio !== null) onAudio?.(item.id, hasAudio); }, [hasAudio, item.id, onAudio]);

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
        if (await confirmAction(text('removeHereConfirm'), { itemName: item.name, danger: false, confirmLabel: text('removeSaved') })) await attempt(listening.removeHere);
    };

    const duration = (value) => durationText(value, { t, formatNumber });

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

    /** This page is then where the book begins; what comes before it is left out. */
    const prepareFrom = (start) => {
        player.current.moveTo(start);
        onShow?.(null, start);
        attempt(() => listening.prepare(start));
    };

    if (!made && !info.wanted) {
        const suggested = visiblePage || info.place?.page || 1;
        const start = (e) => {
            e.preventDefault();
            const typed = Math.min(Math.max(parseInt(startInput, 10) || suggested, 1), pageCount || info.pageCount || Infinity);
            setStartInput(null);
            if (typed === info.place?.page) attempt(() => listening.prepare()); // goes on within the page
            else prepareFrom(typed);
        };
        return (
            <section className="library-listen is-setup" aria-label={text('title')}>
                <p>{text(computer ? 'aboutHere' : 'aboutElsewhere')}</p>
                <form className="library-listen-row" onSubmit={start}>
                    <label className="library-page-number">
                        {text('startPage')}
                        <input type="text" inputMode="numeric" maxLength={5} value={startInput ?? suggested} onFocus={(e) => e.target.select()} onChange={(e) => setStartInput(e.target.value.replace(/\D/g, ''))} />
                    </label>
                    <button type="submit" className="library-btn library-btn-primary" disabled={busy}>{text('prepare')}</button>
                    {close}
                </form>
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
            if (ready.time) return isSaved ? text('preparing') : text('readyPreparing', { time: duration(ready.time) });
            const n = formatNumber(info.next || page || 1);
            return making?.phase === 'making' ? text('preparingPagePart', { n, part: formatNumber(Math.round(making.progress * 100)) }) : text('preparingPage', { n });
        }
        if (!info.needed) return text('ready', { time: duration(ready.time) });
        return [text(computer ? 'waitingHere' : 'waitingElsewhere'), count].filter(Boolean).join(' ');
    };
    const canStart = making?.phase === 'failed' || (computer && info.needed && !making && !info.making);
    const canStop = making || info.making || info.needed;
    const status = () => {
        // While it is being prepared, the note beside it says so
        if (state?.waiting === 'notMade' && !making && !info.making) return text('pageNotMade', { n: formatNumber(page) });
        if (state?.waiting === 'loading' && state.playing) return t('admin.library.loading');
        return text('page', { n: formatNumber(page || 1) });
    };
    const canPlay = spoken > 0;
    const elsewhere = Boolean(visiblePage && page && visiblePage !== page);

    const link = (label, onClick) => <button type="button" className="library-listen-link" disabled={busy} onClick={onClick}>{label}</button>;
    /** A button with its words where there is room for them */
    const action = (Icon, label, onClick, props) => (
        <button type="button" className="library-listen-action" onClick={onClick} title={label} aria-label={label} {...props}><Icon /><span>{label}</span></button>
    );
    // Not the page just heard, while the next one is being prepared
    const canPlayHere = elsewhere && seconds.get(visiblePage) > 0 && !(state?.waiting === 'notMade' && visiblePage === page - 1);
    const canPrepareHere = elsewhere && !seconds.has(visiblePage) && !listening.offline;
    const canPrepareMore = made > 0 && !isDone && !listening.offline && making?.phase !== 'failed';
    const canSave = !saved && saving === null && spoken > 0;
    const isFirst = Boolean(making || info.making) && !ready.time && (info.next || page) === page; // the note names the page
    const showProgress = saving === null && info.wanted && (canStart || canStop || (!isDone && !isSaved));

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
                {!(isFirst && showProgress) && (
                    <div className="library-listen-place">
                        {onShow && elsewhere
                            ? <button type="button" className="library-listen-link" onClick={() => onShow(mark, page)} title={text('showPlace')}>{status()}</button>
                            : status()}
                    </div>
                )}
                <div className="library-listen-notes">
                    {isDone && <span>{text('left', { time: duration(ready.time) })}</span>}
                    {saving !== null && <span role="status">{text('saving', { n: formatNumber(Math.round(saving * 100)) })}</span>}
                    {saving === null && savedTime > 0 && <span>{text('savedHere', { time: duration(savedTime) })}</span>}
                    {saving === null && saved && link(text(savedTime > 0 ? 'removeSaved' : 'removeHere'), removeHere)}
                    {showProgress && <span role="status">{progress()}</span>}
                    {showProgress && canStart && link(text(making ? 'tryAgain' : 'prepareHere'), () => attempt(() => listening.prepare()))}
                    {showProgress && !canStart && canStop && link(text('stop'), () => attempt(listening.stop))}
                    {canPrepareMore && link(text('prepareRest'), () => attempt(async () => {
                        await listening.prepare(null, { more: true });
                        notify(text('moreAsked'));
                    }))}
                    {canSave && link(text('saveHere'), () => attempt(listening.saveHere, 'saveFailed'))}
                    {canPlayHere && link(text('fromPage', { n: formatNumber(visiblePage) }), () => player.current.playFrom(visiblePage))}
                    {canPrepareHere && link(text('prepareFrom', { n: formatNumber(visiblePage) }), () => prepareFrom(visiblePage))}
                </div>
                {!listening.offline && action(DeleteIcon, text('remove'), removeAll, { disabled: busy })}
                <SpeedMenu speed={state?.speed || 1} onChange={(speed) => player.current.setSpeed(speed)} />
                {close}
            </div>
        </section>
    );
};

export default ListenBar;
