import React, { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useContent } from '../../utils/ContentContext';
import {
    SHORTCUTS,
    SHORTCUT_PAGES,
    formatShortcutKeys,
    getShortcutPage,
    installShortcutListener,
    setShortcutAppActions,
} from '../../utils/adminShortcuts';

// Opens with Ctrl+/ and lists every admin shortcut, grouped by page,
// with the current page first.
export const ShortcutsDialog = ({ page, onClose }) => {
    const { t } = useContent();
    const closeRef = useRef(null);

    useEffect(() => {
        const previous = document.activeElement;
        closeRef.current?.focus();
        const onKeyDown = (event) => {
            const toggle = (event.ctrlKey || event.metaKey) && (event.code === 'Slash' || event.key === '/');
            if (event.key === 'Escape' || toggle) {
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            if (previous && typeof previous.focus === 'function') previous.focus({ preventScroll: true });
        };
    }, [onClose]);

    const order = [
        ...(page && page !== 'global' ? [page] : []),
        'global',
        ...SHORTCUT_PAGES.filter((name) => name !== 'global' && name !== page),
    ];

    return (
        <div className="admin-shortcuts-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div
                className="admin-shortcuts-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="admin-shortcuts-title"
            >
                <header className="admin-shortcuts-header">
                    <div>
                        <h2 id="admin-shortcuts-title">{t('admin.shortcuts.title')}</h2>
                        <p>{t('admin.shortcuts.intro')}</p>
                    </div>
                    <button
                        ref={closeRef}
                        type="button"
                        className="admin-shortcuts-close"
                        onClick={onClose}
                        aria-label={t('admin.shortcuts.close')}
                    >
                        ✕
                    </button>
                </header>
                <div className="admin-shortcuts-body">
                    {order.map((name) => (
                        <section
                            key={name}
                            className={`admin-shortcuts-group${name === page ? ' is-current' : ''}`}
                            aria-labelledby={`admin-shortcuts-${name}`}
                        >
                            <h3 id={`admin-shortcuts-${name}`}>
                                {t(`admin.shortcuts.pages.${name}`)}
                                {name === page && <span className="admin-shortcuts-here">{t('admin.shortcuts.thisPage')}</span>}
                            </h3>
                            <dl>
                                {SHORTCUTS[name]
                                    .filter((entry) => !entry.hideInList)
                                    .map((entry) => (
                                        <div className="admin-shortcuts-row" key={entry.id}>
                                            <dt>{t(`admin.shortcuts.items.${entry.id}`)}</dt>
                                            <dd>
                                                {formatShortcutKeys(entry).map((steps, idx) => (
                                                    <React.Fragment key={steps.join(' ')}>
                                                        {idx > 0 && <span className="admin-shortcuts-or">{t('admin.shortcuts.or')}</span>}
                                                        <span className="admin-shortcuts-keys">
                                                            {steps.map((step, stepIdx) => (
                                                                <React.Fragment key={`${step}-${stepIdx}`}>
                                                                    {stepIdx > 0 && <span className="admin-shortcuts-then">{t('admin.shortcuts.then')}</span>}
                                                                    <kbd>{step}</kbd>
                                                                </React.Fragment>
                                                            ))}
                                                        </span>
                                                    </React.Fragment>
                                                ))}
                                            </dd>
                                        </div>
                                    ))}
                            </dl>
                        </section>
                    ))}
                </div>
            </div>
        </div>
    );
};

// Mounted once by AdminLayout: owns the key listener, navigation and the dialog.
const AdminShortcuts = ({ helpOpen, setHelpOpen }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const page = getShortcutPage(location.pathname);
    const helpOpenRef = useRef(helpOpen);
    helpOpenRef.current = helpOpen;

    useEffect(() => {
        setShortcutAppActions({
            getPage: () => getShortcutPage(window.location.pathname),
            openHelp: () => setHelpOpen(true),
            navigate: (path) => navigate(path),
            isHelpOpen: () => helpOpenRef.current,
        });
    }, [navigate, setHelpOpen]);

    useEffect(() => installShortcutListener(), []);

    const close = useCallback(() => setHelpOpen(false), [setHelpOpen]);
    return helpOpen ? <ShortcutsDialog page={page} onClose={close} /> : null;
};

export default AdminShortcuts;
