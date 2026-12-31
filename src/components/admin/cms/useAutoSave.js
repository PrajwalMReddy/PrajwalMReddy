import { useCallback, useEffect, useRef } from 'react';

const PAUSE_MS = 800;

/**
 * Saves `value` shortly after it changes, and at once when the form closes or the page is hidden.
 *
 * key: which thing is being edited; a new key starts over, with its value as already saved.
 * value: what would be saved, or null while it can't be (a missing title, for example).
 */
export default function useAutoSave(key, value, save) {
    const json = value == null ? null : JSON.stringify(value);
    const state = useRef({ key: undefined, saved: null, change: null, timer: 0 });

    const flush = useCallback(() => {
        const { current } = state;
        clearTimeout(current.timer);
        const { change } = current;
        current.change = null;
        if (!change) return;
        current.saved = change.json;
        change.save(change.value);
    }, []);

    useEffect(() => {
        const { current } = state;
        if (current.key !== key) {
            flush();
            current.key = key;
            current.saved = json;
            return;
        }
        clearTimeout(current.timer);
        current.change = json === null || json === current.saved ? null : { json, value, save };
        if (current.change) current.timer = setTimeout(flush, PAUSE_MS);
    }, [key, json]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        // Leaving with a change this new: the browser asks first, which gives it time to be saved
        const onLeave = (event) => {
            if (!state.current.change) return;
            flush();
            event.preventDefault();
            event.returnValue = '';
        };
        const onHidden = () => { if (document.visibilityState === 'hidden') flush(); };
        document.addEventListener('visibilitychange', onHidden);
        window.addEventListener('pagehide', flush);
        window.addEventListener('beforeunload', onLeave);
        return () => {
            document.removeEventListener('visibilitychange', onHidden);
            window.removeEventListener('pagehide', flush);
            window.removeEventListener('beforeunload', onLeave);
            flush();
        };
    }, [flush]);
}
