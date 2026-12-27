import { useEffect, useRef, useState } from 'react';

const LONGEST_MS = 15000;

/**
 * Asks once when the component appears: { status: 'loading' | 'ready' | 'error', answer, retry }. ask is given a
 * signal that is aborted when the component goes away or the answer takes too long. For another question, give
 * the component another key.
 */
export const useAnswer = (ask) => {
    const askRef = useRef(ask);
    const [attempt, setAttempt] = useState(0);
    const [state, setState] = useState({ status: 'loading' });

    useEffect(() => {
        const abort = new AbortController();
        let wanted = true;
        const timer = setTimeout(() => abort.abort(), LONGEST_MS);
        askRef.current(abort.signal)
            .then((answer) => wanted && setState({ status: 'ready', answer }))
            .catch((error) => {
                if (!wanted) return;
                console.error('Lookup failed:', error);
                setState({ status: 'error' });
            })
            .finally(() => clearTimeout(timer));
        return () => {
            wanted = false;
            clearTimeout(timer);
            abort.abort();
        };
    }, [attempt]);

    const retry = () => {
        setState({ status: 'loading' });
        setAttempt((n) => n + 1);
    };
    return { ...state, retry };
};
