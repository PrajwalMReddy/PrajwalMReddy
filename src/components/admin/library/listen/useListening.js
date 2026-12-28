import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getListening, isComputer, loadAudio, removeListening, updateListening } from '../../../../utils/listeningApi';
import { getSavedBook, getSavedPage, removeSavedBook, saveBook, savePlaceHere } from '../../../../utils/savedBooks';
import { prepareHere, stopHere, watchMaking } from '../../../../utils/speech';

const LOOK_MS = 10 * 1000; // while pages are being made elsewhere

/**
 * What is known of a PDF's audio, and what can be done with it.
 * info is null while loading: { voice, wanted, pageCount, making, place, pages }. making is this computer's own work.
 */
export function useListening({ id, name }) {
    const [info, setInfo] = useState(null);
    const [failed, setFailed] = useState(false);
    const [offline, setOffline] = useState(false); // only what is on this device is known
    const [making, setMaking] = useState(null);
    const [saved, setSaved] = useState(null); // the book on this device
    const [saving, setSaving] = useState(null); // 0…1
    const savedRef = useRef(null);
    savedRef.current = saved && (!info || saved.voice === info.voice) ? saved : null;
    const stopSaving = useRef(null);
    const shown = useRef(false);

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
            if (here) setInfo((before) => before || { ...here, wanted: false, making: false });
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

    const wanted = Boolean(info?.wanted);
    useEffect(() => {
        if (!wanted) return undefined;
        const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), LOOK_MS);
        return () => clearInterval(timer);
    }, [wanted, refresh]);

    const load = useCallback(async (page) => (savedRef.current && await getSavedPage(id, page).catch(() => null)) || loadAudio(id, page), [id]);

    return useMemo(() => ({
        info,
        failed,
        offline,
        making,
        saved: savedRef.current,
        saving,
        refresh,
        load,
        async prepare(voice) {
            await updateListening(id, { voice, wanted: true });
            await refresh();
            if (isComputer()) await prepareHere(id);
        },
        async stop() {
            await updateListening(id, { wanted: false });
            if (isComputer()) await stopHere(id);
            await refresh();
        },
        async remove() {
            if (isComputer()) await stopHere(id);
            await removeListening(id);
            await removeSavedBook(id);
            await refresh();
        },
        async saveHere() {
            const abort = new AbortController();
            stopSaving.current = abort;
            setSaving(0);
            try {
                await saveBook({ id, name, ...info }, (page) => loadAudio(id, page), { signal: abort.signal, onProgress: (value) => shown.current && setSaving(value) });
            } finally {
                if (shown.current) {
                    setSaving(null);
                    setSaved(await getSavedBook(id).catch(() => null));
                }
            }
        },
        async removeHere() {
            await removeSavedBook(id);
            setSaved(null);
        },
        savePlace(place) {
            savePlaceHere(id, place).catch(() => {});
            updateListening(id, { place }, { keepalive: true }).catch(() => {});
        },
    }), [id, name, info, failed, offline, making, saved, saving, refresh, load]);
}
