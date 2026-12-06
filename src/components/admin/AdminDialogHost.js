import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { registerDialogHost } from '../../utils/adminDialog';

// Draws confirmAction() / showAlert() requests one at a time, in the admin's own style.
const AdminDialogHost = () => {
    const { t } = useContent();
    const [queue, setQueue] = useState([]);
    const current = queue[0] || null;
    const cancelRef = useRef(null);
    const confirmRef = useRef(null);
    const dialogRef = useRef(null);

    useEffect(() => registerDialogHost((request) => setQueue((prev) => [...prev, request])), []);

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
        const first = current.kind === 'confirm' && current.danger ? cancelRef.current : confirmRef.current;
        first?.focus();

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                settle(current.kind === 'alert' ? undefined : false);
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

    if (!current) return null;

    const isConfirm = current.kind === 'confirm';
    const confirmLabel =
        current.confirmLabel || (isConfirm && current.danger ? t('admin.dialog.delete') : t('admin.dialog.ok'));

    return (
        <div
            className="admin-dialog-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) settle(isConfirm ? false : undefined);
            }}
        >
            <div
                ref={dialogRef}
                className={`admin-dialog${current.danger ? ' is-danger' : ''}${isConfirm ? '' : ' is-alert'}`}
                role={isConfirm ? 'alertdialog' : 'dialog'}
                aria-modal="true"
                aria-labelledby="admin-dialog-message"
                aria-describedby={current.detail ? 'admin-dialog-detail' : undefined}
            >
                <div className="admin-dialog-icon" aria-hidden="true">
                    {isConfirm && current.danger ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                    ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                    )}
                </div>
                <div className="admin-dialog-text">
                    <p id="admin-dialog-message" className="admin-dialog-message">{current.message}</p>
                    {current.detail && (
                        <p id="admin-dialog-detail" className="admin-dialog-detail">{current.detail}</p>
                    )}
                </div>
                <div className="admin-dialog-actions">
                    {isConfirm && (
                        <button
                            ref={cancelRef}
                            type="button"
                            className="admin-dialog-btn"
                            onClick={() => settle(false)}
                        >
                            {current.cancelLabel || t('admin.dialog.cancel')}
                        </button>
                    )}
                    <button
                        ref={confirmRef}
                        type="button"
                        className={`admin-dialog-btn is-primary${current.danger ? ' is-danger' : ''}`}
                        onClick={() => settle(isConfirm ? true : undefined)}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AdminDialogHost;
