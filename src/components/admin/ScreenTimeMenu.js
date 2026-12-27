import React, { useEffect, useRef, useState } from 'react';

/** A button that opens a small menu below it, as the tag filter of To-do. count: shown on the button when not 0. */
const ScreenTimeMenu = ({ icon, label, title = label, count, className = '', children }) => {
    const [open, setOpen] = useState(false);
    const wrap = useRef(null);
    const button = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        // A question about something in the menu leaves it open
        const isOutside = (target) => !wrap.current?.contains(target) && !target.closest?.('[role="alertdialog"]');
        const onPointerDown = (event) => isOutside(event.target) && setOpen(false);
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [open]);

    const onKeyDown = (event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        button.current.focus();
        setOpen(false);
    };

    return (
        <div className="admin-todo-tag-filter-wrap" ref={wrap} onKeyDown={onKeyDown}>
            <button
                ref={button}
                type="button"
                className={`admin-todo-tag-filter-btn ${count ? 'has-active' : ''} ${open ? 'is-open' : ''}`}
                aria-expanded={open}
                title={title}
                onClick={() => setOpen(!open)}
            >
                {icon}
                <span>{label}</span>
                {count && <span className="admin-todo-tag-filter-badge">{count}</span>}
                <svg className={`admin-todo-tag-filter-arrow ${open ? 'rotated' : ''}`} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>
            {open && (
                <div className={`admin-todo-tag-dropdown-menu ${className}`} tabIndex={-1}>
                    <div className="admin-todo-tag-dropdown-header">
                        <span className="admin-todo-tag-dropdown-title">{title}</span>
                    </div>
                    {children}
                </div>
            )}
        </div>
    );
};

export default ScreenTimeMenu;
