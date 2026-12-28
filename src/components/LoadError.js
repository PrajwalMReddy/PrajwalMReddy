import React, { useEffect, useRef, useState } from 'react';
import { useContent } from '../utils/ContentContext';
import '../load-error.css';

/** The one "Retry" button of the site. While onRetry's promise runs, its arrow turns and it can't be pressed again. */
export const RetryButton = ({ onRetry, className = 'retry-button' }) => {
    const { t } = useContent();
    const [busy, setBusy] = useState(false);
    const shown = useRef(false);
    useEffect(() => {
        shown.current = true;
        return () => { shown.current = false; };
    }, []);

    const retry = async () => {
        setBusy(true);
        try {
            await onRetry();
        } finally {
            if (shown.current) setBusy(false);
        }
    };

    return (
        <button type="button" className={`${className}${busy ? ' is-busy' : ''}`} onClick={retry} disabled={busy}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
                <path d="M21 3v5h-5" />
            </svg>
            {t('admin.actions.retry')}
        </button>
    );
};

/** Says that something could not be loaded, with a button to try again. centered: for an area with nothing else in it. */
const LoadError = ({ message, onRetry, centered }) => {
    const { t } = useContent();
    return (
        <div className={`load-error${centered ? ' is-centered' : ''}`} role="alert">
            <p>{message || t('admin.errors.notLoaded')}</p>
            <RetryButton onRetry={onRetry} />
        </div>
    );
};

export default LoadError;
