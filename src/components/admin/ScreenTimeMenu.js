import React, { useEffect, useRef, useState } from 'react';

/** A button that opens a small menu below it, as the tag filter of To-do. */
const ScreenTimeMenu = ({ icon, label, className = '', children }) => {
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
                className={`admin-todo-tag-filter-btn ${open ? 'is-open' : ''}`}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
            >
                {icon}
                <span>{label}</span>
                <svg className={`admin-todo-tag-filter-arrow ${open ? 'rotated' : ''}`} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>
            {open && (
                <div className={`admin-todo-tag-dropdown-menu ${className}`} tabIndex={-1}>
                    <div className="admin-todo-tag-dropdown-header">
                        <span className="admin-todo-tag-dropdown-title">{label}</span>
                    </div>
                    {children}
                </div>
            )}
        </div>
    );
};

export default ScreenTimeMenu;
