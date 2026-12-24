import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../utils/AuthContext';
import { useContent } from '../../utils/ContentContext';
import { hasDesktop, hideCapture, openPage, setSchedule } from '../../utils/desktop';
import { buildSchedule } from '../../utils/desktopSchedule';
import { syncUsage, syncUsageRules } from '../../utils/screenTimeApi';
import { siteHref } from '../../utils/siteUrls';
import { REMINDERS_API } from './dashboard/reminderUtils';
import { TODO_API } from './todo/todoUtils';
import '../../admin-desktop.css';

const NOTES_API = '/api/notes';

const getJson = async (url) => {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(`load failed: ${url}`);
    return res.json();
};

/**
 * The desktop app's quick capture box (/admin/desktop). The app keeps this page loaded in a small
 * hidden window, so it also tells the app what to notify about: the app calls desktopSync() now
 * and then, and the site's own reminder rules decide. It also saves the screen time the app recorded.
 */
const DesktopCapture = () => {
    const { t, language, formatNumber } = useContent();
    const { authenticated, loading, checkSession } = useAuth();
    const [kind, setKind] = useState('note');
    const [text, setText] = useState('');
    const [status, setStatus] = useState('idle');
    const inputRef = useRef(null);

    const sync = useCallback(async () => {
        if (!hasDesktop('set_schedule')) return;
        try {
            const [reminders, notes] = await Promise.all([getJson(REMINDERS_API), getJson(NOTES_API)]);
            await setSchedule(buildSchedule({ reminders, notes, t, formatNumber }), language);
        } catch {
            // Offline or signed out: the app keeps the last list
        }
        // On its own, so that a failure here doesn't hold up the notifications
        syncUsage().then(() => syncUsageRules({ t, formatNumber })).catch(() => {});
    }, [t, formatNumber, language]);

    useEffect(() => {
        const refresh = () => {
            checkSession();
            sync();
        };
        const focus = () => inputRef.current?.focus();
        window.addEventListener('desktop-sync', refresh);
        window.addEventListener('focus', focus);
        return () => {
            window.removeEventListener('desktop-sync', refresh);
            window.removeEventListener('focus', focus);
        };
    }, [checkSession, sync]);

    useEffect(() => {
        if (authenticated) sync();
    }, [authenticated, sync]);

    const hide = useCallback(() => {
        setStatus('idle');
        if (hasDesktop('hide_capture')) hideCapture();
    }, []);

    // On the window, so that it also works while nothing in the box has the focus
    useEffect(() => {
        const onEscape = (event) => {
            if (event.key === 'Escape') hide();
        };
        window.addEventListener('keydown', onEscape);
        return () => window.removeEventListener('keydown', onEscape);
    }, [hide]);

    const save = async () => {
        const [title, ...rest] = text.trim().split('\n');
        if (!title || status === 'saving') return;
        setStatus('saving');
        const details = rest.join('\n').trim();
        try {
            const res = await fetch(kind === 'note' ? NOTES_API : TODO_API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(kind === 'note' ? { title, content: details } : { title, description: details }),
            });
            if (!res.ok) throw new Error('save failed');
            setText('');
            hide();
        } catch {
            // The text stays, so nothing typed is lost
            setStatus('failed');
        }
    };

    const onKeyDown = (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            save();
        }
    };

    if (loading) return <div role="main" className="desktop-capture" />;

    if (!authenticated) {
        return (
            <div role="main" className="desktop-capture">
                <p>{t('admin.desktop.signedOut')}</p>
                <button
                    type="button"
                    className="desktop-capture-save"
                    onClick={() => { openPage(siteHref('/admin/login')); hide(); }}
                >
                    {t('admin.desktop.signIn')}
                </button>
            </div>
        );
    }

    return (
        <div role="main" className="desktop-capture" onKeyDown={onKeyDown}>
            <div className="desktop-capture-kinds" role="group" aria-label={t('admin.desktop.kind')}>
                {['note', 'task'].map((option) => (
                    <button
                        key={option}
                        type="button"
                        aria-pressed={kind === option}
                        onClick={() => { setKind(option); inputRef.current?.focus(); }}
                    >
                        {t(`admin.desktop.${option}`)}
                    </button>
                ))}
            </div>
            <textarea
                ref={inputRef}
                autoFocus
                value={text}
                aria-label={t('admin.desktop.placeholder')}
                placeholder={t('admin.desktop.placeholder')}
                onChange={(event) => { setText(event.target.value); setStatus('idle'); }}
            />
            <div className="desktop-capture-footer">
                <span role="status">
                    {status === 'failed' ? t('admin.desktop.failed') : t('admin.desktop.hint')}
                </span>
                <button
                    type="button"
                    className="desktop-capture-save"
                    disabled={!text.trim() || status === 'saving'}
                    onClick={save}
                >
                    {t('admin.desktop.save')}
                </button>
            </div>
        </div>
    );
};

export default DesktopCapture;
