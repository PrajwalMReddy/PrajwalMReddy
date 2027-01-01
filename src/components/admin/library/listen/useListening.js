import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getListening, isComputer, loadAudio, removeListening, updateListening } from '../../../../utils/listeningApi';
import { getSavedBook, getSavedPage, removeSavedBook, saveBook, savePlaceHere } from '../../../../utils/savedBooks';
import { prepareHere, stopHere, watchMaking } from '../../../../utils/speech';

const LOOK_MS = 10 * 1000; // while pages are being made elsewhere
const LOOK_IDLE_MS = 60 * 1000; // while there is enough
const START_MS = 2 * 60 * 1000; // another book's page may have to be finished first

/**
 * What is known of a PDF's audio, and what can be done with it.
 * info is null while loading (see getListening). making is this computer's own work. Set isPlaying.current while it plays.
 */
export function useListening({ id, name }) {
    const [info, setInfo] = useState(null);
    const [failed, setFailed] = useState(false);
    const [offline, setOffline] = useState(false); // only what is on this device is known
    const [making, setMaking] = useState(null);
    const [starting, setStarting] = useState(false); // asked for here, and not begun yet
    const [saved, setSaved] = useState(null); // the book on this device
    const [saving, setSaving] = useState(null); // 0…1
    const savedRef = useRef(null);
    savedRef.current = saved && (!info || saved.voice === info.voice) ? saved : null;
    const stopSaving = useRef(null);
    const shown = useRef(false);
    const isPlaying = useRef(false);

    const refresh = useCallback(async () => {
        const here = await getSavedBook(id).catch(() => null);
        try {
            const next = await getListening(id);
            // This device was last to play it, without internet
            if (here?.place && !(next.place?.at >= here.place.at)) {
                next.place = here.place;
                updateListening(id, { place: here.place }).catch(() => {});
            }
            if (!shown.current) return;
            setInfo(next);
            setFailed(false);
            setOffline(false);
        } catch {
            if (!shown.current) return;
            if (here) setInfo((before) => before || { ...here, wanted: false, needed: false, making: false });
            setFailed(!here);
            setOffline(true);
        }
        if (shown.current) setSaved(here || null);
    }, [id]);

    useEffect(() => {
        shown.current = true;
        refresh();
        return () => {
            shown.current = false;
            stopSaving.current?.abort();
        };
    }, [refresh]);

    useEffect(() => (isComputer() ? watchMaking((state) => setMaking(state.id === id ? state : null)) : undefined), [id]);
    const madeAt = making?.madeAt;
    useEffect(() => { if (madeAt) refresh(); }, [madeAt, refresh]);

    const hasBegun = Boolean(making || info?.making);
    useEffect(() => {
        if (!starting) return undefined;
        if (hasBegun) setStarting(false);
        const timer = setTimeout(() => setStarting(false), START_MS);
        return () => clearTimeout(timer);
    }, [starting, hasBegun]);

    const wanted = Boolean(info?.wanted);
    const isBusy = Boolean(info?.needed || info?.making);
    useEffect(() => {
        if (!wanted) return undefined;
        // Also with the screen locked, or the player would not know of the pages made since
        const timer = setInterval(() => (document.visibilityState === 'visible' || isPlaying.current) && refresh(), isBusy ? LOOK_MS : LOOK_IDLE_MS);
        return () => clearInterval(timer);
    }, [wanted, isBusy, refresh]);

    const load = useCallback(async (page) => (savedRef.current && await getSavedPage(id, page).catch(() => null)) || loadAudio(id, page), [id]);

    const save = useCallback(async (onProgress) => {
        if (stopSaving.current) return;
        const abort = new AbortController();
        stopSaving.current = abort;
        try {
            await saveBook({ id, name, ...info }, (page) => loadAudio(id, page), { signal: abort.signal, onProgress });
        } finally {
            stopSaving.current = null;
            const here = await getSavedBook(id).catch(() => null);
            if (shown.current) setSaved(here);
        }
    }, [id, name, info]);

    // A book that is kept here gets the pages made since
    useEffect(() => {
        const here = new Set(savedRef.current?.pages.map(([page]) => page));
        if (savedRef.current && !offline && info.pages.some(([page]) => !here.has(page))) save().catch(() => {});
    }, [info]);

    return useMemo(() => ({
        isPlaying,
        info,
        failed,
        offline,
        making: making || (starting ? { phase: 'opening', progress: 0 } : null),
        saved: savedRef.current,
        saving,
        refresh,
        load,
        /** page: where to begin, if not at the place kept. more: also when there is enough for now. */
        async prepare(page, { more = false } = {}) {
            const place = page && { page, time: 0, at: Date.now() + 1 }; // newer than the place saved on leaving the last page
            setStarting(isComputer());
            try {
                await updateListening(id, { wanted: true, ...(place && { place }), ...(more && { more }) });
                if (place) await savePlaceHere(id, place).catch(() => {});
                await refresh();
                if (isComputer()) await prepareHere(id);
            } catch (error) {
                setStarting(false);
                throw error;
            }
        },
        async stop() {
            setStarting(false);
            await updateListening(id, { wanted: false });
            if (isComputer()) await stopHere(id);
            await refresh();
        },
        async remove() {
            setStarting(false);
            if (isComputer()) await stopHere(id);
            await removeListening(id);
            await removeSavedBook(id);
            await refresh();
        },
        async saveHere() {
            setSaving(0);
            try {
                await save((value) => shown.current && setSaving(value));
            } finally {
                if (shown.current) setSaving(null);
            }
        },
        async removeHere() {
            stopSaving.current?.abort();
            await removeSavedBook(id);
            setSaved(null);
        },
        savePlace(place) {
            savePlaceHere(id, place).catch(() => {});
            updateListening(id, { place }, { keepalive: true }).catch(() => {});
        },
    }), [id, name, info, failed, offline, making, starting, saved, saving, refresh, load, save]);
}
