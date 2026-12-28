import React, { useEffect, useRef, useState } from 'react';
import { useContent } from '../../../../utils/ContentContext';
import { SPEEDS } from '../../../../utils/bookPlayer';

const COLUMNS = 4; // as in admin-library.css
const STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };

/** How fast a book is read: a button with the speed, and all speeds above it. */
const SpeedMenu = ({ speed, onChange }) => {
    const { t, formatNumber } = useContent();
    const [open, setOpen] = useState(false);
    const root = useRef(null);
    const button = useRef(null);
    const list = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        list.current.querySelector('[aria-checked="true"]')?.focus();
        const onPointerDown = (e) => !root.current.contains(e.target) && setOpen(false);
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation(); // full screen stays
            setOpen(false);
            button.current.focus();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown, true);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown, true);
        };
    }, [open]);

    const move = (e) => {
        const step = STEPS[e.key];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation(); // the arrows also turn pages
        const choices = [...list.current.children];
        choices[choices.indexOf(document.activeElement) + step]?.focus();
    };
    const choose = (next) => {
        onChange(next);
        setOpen(false);
        button.current.focus();
    };
    const label = t('admin.library.listen.speed');

    return (
        <div className="library-speed" ref={root} onBlur={(e) => e.relatedTarget && !root.current.contains(e.relatedTarget) && setOpen(false)}>
            <button type="button" className="library-speed-button" ref={button} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title={label} aria-label={`${label}: ${formatNumber(speed)}×`}>
                {formatNumber(speed)}×
            </button>
            {open && (
                <div className="library-speed-list" role="menu" aria-label={label} ref={list} onKeyDown={move}>
                    {SPEEDS.map((one) => (
                        <button key={one} type="button" role="menuitemradio" aria-checked={one === speed} tabIndex={one === speed ? 0 : -1} onClick={() => choose(one)}>{formatNumber(one)}×</button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default SpeedMenu;
