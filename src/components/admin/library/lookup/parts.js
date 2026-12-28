import React, { useEffect, useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { notify } from '../../../../utils/adminDialog';
import { readAloud } from '../../../../utils/readAloud';
import { CopyIcon, SpeakerIcon, StopIcon } from '../icons';

/** What a button of the bar shows: its icon above its name. */
export const BarLabel = ({ Icon, children }) => (
    <>
        <Icon />
        <span>{children}</span>
    </>
);

/** Reads the text aloud, and stops when pressed again, or when the text changes or goes away. inBar: with its name below the icon. */
export const ReadButton = ({ text, inBar }) => {
    const { t } = useContent();
    const [reading, setReading] = useState(false);
    const stop = useRef(null);
    useEffect(() => () => stop.current?.(), [text]);

    const toggle = () => {
        if (reading) return stop.current();
        setReading(true);
        stop.current = readAloud(text, {
            onEnd: () => setReading(false),
            onNoVoice: () => notify(t('admin.library.selection.noVoice'), { type: 'error' }),
        });
    };
    const label = t(`admin.library.selection.${reading ? 'stop' : 'read'}`);
    const Icon = reading ? StopIcon : SpeakerIcon;
    if (inBar) return <button type="button" className="library-lookup-action" onClick={toggle}><BarLabel Icon={Icon}>{label}</BarLabel></button>;
    return (
        <button type="button" className="library-icon-btn" onClick={toggle} title={label} aria-label={label}>
            <Icon />
        </button>
    );
};

export const CopyButton = ({ text, inBar }) => {
    const { t } = useContent();
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            notify(t('admin.library.selection.copied'));
        } catch {
            notify(t('admin.library.selection.copyFailed'), { type: 'error' });
        }
    };
    const label = t('admin.library.selection.copy');
    if (inBar) return <button type="button" className="library-lookup-action" onClick={copy}><BarLabel Icon={CopyIcon}>{label}</BarLabel></button>;
    return (
        <button type="button" className="library-icon-btn" onClick={copy} title={label} aria-label={label}>
            <CopyIcon />
        </button>
    );
};

export const Loading = () => {
    const { t } = useContent();
    return (
        <div className="library-lookup-loading" role="status" aria-label={t('admin.library.selection.looking')}>
            <span />
            <span />
        </div>
    );
};

export const Failed = ({ message, onRetry }) => {
    const { t } = useContent();
    return (
        <div className="library-lookup-failed" role="alert">
            <p>{message}</p>
            <button type="button" className="library-btn" onClick={onRetry}>{t('admin.library.retry')}</button>
        </div>
    );
};

export const OutsideLink = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
