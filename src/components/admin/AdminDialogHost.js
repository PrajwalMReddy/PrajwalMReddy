import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { registerDialogHost } from '../../utils/adminDialog';

const TOAST_MS = { success: 3200, info: 4000, error: 6500 };
const MAX_TOASTS = 3;

const TrashIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <line x1="10" y1="11" x2="10" y2="17" />
        <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
);

const QuestionIcon = () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
);

const ToastIcon = ({ type }) => {
    if (type === 'error') {
        return (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                <line x1="12" y1="6" x2="12" y2="13" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
            </svg>
        );
    }
    if (type === 'info') {
        return (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                <line x1="12" y1="11" x2="12" y2="18" />
                <line x1="12" y1="6" x2="12.01" y2="6" />
            </svg>
        );
    }
    return (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="5 12.5 10 17 19 7" />
        </svg>
    );
};

// Draws confirmAction() questions one at a time, and notify() / showAlert() notices as a stack
// at the bottom of the screen, in the admin's own style.
const AdminDialogHost = () => {
    const { t } = useContent();
    const [queue, setQueue] = useState([]);
    const [toasts, setToasts] = useState([]);
    const current = queue[0] || null;
    const cancelRef = useRef(null);
    const confirmRef = useRef(null);
    const dialogRef = useRef(null);
    const timersRef = useRef(new Map());
    const nextIdRef = useRef(1);

    const dismissToast = useCallback((id) => {
        const timer = timersRef.current.get(id);
        if (timer) clearTimeout(timer);
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, []);

    const scheduleDismiss = useCallback(
        (toast) => {
            const ms = toast.duration || TOAST_MS[toast.type] || TOAST_MS.success;
            timersRef.current.set(toast.id, setTimeout(() => dismissToast(toast.id), ms));
        },
        [dismissToast]
    );

    useEffect(
        () =>
            registerDialogHost((request) => {
                if (request.kind === 'toast') {
                    const toast = { ...request, id: nextIdRef.current++ };
                    setToasts((prev) => {
                        // The same message again just restarts its timer instead of stacking.
                        const existing = prev.find((item) => item.message === toast.message && item.type === toast.type);
                        if (existing) {
                            clearTimeout(timersRef.current.get(existing.id));
                            scheduleDismiss(existing);
                            return prev;
                        }
                        scheduleDismiss(toast);
                        const next = [...prev, toast];
                        next.slice(0, Math.max(0, next.length - MAX_TOASTS)).forEach((old) => {
                            clearTimeout(timersRef.current.get(old.id));
                            timersRef.current.delete(old.id);
                        });
                        return next.slice(-MAX_TOASTS);
                    });
                    return;
                }
                setQueue((prev) => [...prev, request]);
            }),
        [scheduleDismiss]
    );

    useEffect(() => {
        const timers = timersRef.current;
        return () => timers.forEach((timer) => clearTimeout(timer));
    }, []);

    const settle = useCallback(
        (result) => {
            if (!current) return;
            current.resolve(result);
            setQueue((prev) => prev.slice(1));
        },
        [current]
    );

    useEffect(() => {
        if (!current) return undefined;
        const previous = document.activeElement;
        document.body.setAttribute('data-admin-dialog', 'open');
        // Destructive questions start on Cancel so a stray Enter never deletes anything.
        // The ring only shows once the keyboard is used, not on the click that opened this.
        const first = current.danger ? cancelRef.current : confirmRef.current;
        first?.focus({ preventScroll: true, focusVisible: false });

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                settle(false);
                return;
            }
            if (event.key === 'Tab') {
                const buttons = Array.from(dialogRef.current?.querySelectorAll('button') || []);
                if (buttons.length === 0) return;
                const idx = buttons.indexOf(document.activeElement);
                const next = event.shiftKey ? (idx <= 0 ? buttons.length - 1 : idx - 1) : (idx + 1) % buttons.length;
                event.preventDefault();
                buttons[next].focus();
                return;
            }
            // Keep page shortcuts and the modal underneath from reacting while this is open.
            event.stopPropagation();
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            document.body.removeAttribute('data-admin-dialog');
            if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
                previous.focus({ preventScroll: true });
            }
        };
    }, [current, settle]);

    const confirmLabel = current
        ? current.confirmLabel || (current.danger ? t('admin.dialog.delete') : t('admin.dialog.ok'))
        : '';
    const detail = current
        ? current.detail || (current.danger ? t('admin.dialog.cannotUndo') : '')
        : '';

    return (
        <>
            {current && (
                <div
                    className="admin-dialog-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) settle(false);
                    }}
                >
                    <div
                        ref={dialogRef}
                        className={`admin-dialog${current.danger ? ' is-danger' : ''}`}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="admin-dialog-message"
                        aria-describedby="admin-dialog-body"
                    >
                        <div className="admin-dialog-icon" aria-hidden="true">
                            {current.danger ? <TrashIcon /> : <QuestionIcon />}
                        </div>
                        <h2 id="admin-dialog-message" className="admin-dialog-message">{current.message}</h2>
                        <div id="admin-dialog-body" className="admin-dialog-body">
                            {current.itemName && (
                                <p className="admin-dialog-item">“{current.itemName}”</p>
                            )}
                            {detail && <p className="admin-dialog-detail">{detail}</p>}
                        </div>
                        <div className="admin-dialog-actions">
                            <button
                                ref={cancelRef}
                                type="button"
                                className="admin-dialog-btn"
                                onClick={() => settle(false)}
                            >
                                {current.cancelLabel || t('admin.dialog.cancel')}
                            </button>
                            <button
                                ref={confirmRef}
                                type="button"
                                className={`admin-dialog-btn is-primary${current.danger ? ' is-danger' : ''}`}
                                onClick={() => settle(true)}
                            >
                                {confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="admin-toast-stack" aria-live="polite" aria-atomic="false">
                {toasts.map((toast) => (
                    <div
                        key={toast.id}
                        className={`admin-toast is-${toast.type}`}
                        role={toast.type === 'error' ? 'alert' : 'status'}
                        onMouseEnter={() => clearTimeout(timersRef.current.get(toast.id))}
                        onMouseLeave={() => scheduleDismiss(toast)}
                    >
                        <span className="admin-toast-icon" aria-hidden="true"><ToastIcon type={toast.type} /></span>
                        <span className="admin-toast-message">{toast.message}</span>
                        <button
                            type="button"
                            className="admin-toast-close"
                            onClick={() => dismissToast(toast.id)}
                            aria-label={t('admin.dialog.dismiss')}
                            title={t('admin.dialog.dismiss')}
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                <line x1="6" y1="6" x2="18" y2="18" />
                                <line x1="18" y1="6" x2="6" y2="18" />
                            </svg>
                        </button>
                    </div>
                ))}
            </div>
        </>
    );
};

export default AdminDialogHost;
