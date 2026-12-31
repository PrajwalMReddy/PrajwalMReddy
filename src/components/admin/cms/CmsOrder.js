import React, { useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';

export const moveItem = (list, from, to) => {
    if (from === to || to < 0 || to >= list.length) return list;
    const copy = [...list];
    copy.splice(to, 0, ...copy.splice(from, 1));
    return copy;
};

/**
 * Dragging a list into order. Only with a mouse: a finger on an item scrolls the page, and the item's
 * window has CmsMoveButtons. Items get itemProps, and the button that opens one gets handleProps.
 */
export const useDragOrder = ({ length, onMove, vertical = false }) => {
    const [drag, setDrag] = useState(null); // { from, to }: the item in hand, and the gap it would go in
    const wasDragged = useRef(false); // letting go of an item is not a click on it
    const listRef = useRef(null);

    const start = (e, from) => {
        wasDragged.current = false;
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        const origin = { x: e.clientX, y: e.clientY };
        let to = null;
        const onPointerMove = ({ clientX, clientY }) => {
            if (!wasDragged.current && Math.hypot(clientX - origin.x, clientY - origin.y) < 5) return;
            wasDragged.current = true;
            const over = document.elementFromPoint(clientX, clientY)?.closest('[data-order]');
            if (over && listRef.current?.contains(over)) {
                const box = over.getBoundingClientRect();
                const isAfter = vertical ? clientY > box.top + box.height / 2 : clientX > box.left + box.width / 2;
                to = Number(over.dataset.order) + (isAfter ? 1 : 0);
            }
            setDrag({ from, to });
        };
        const stop = () => {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', drop);
            window.removeEventListener('pointercancel', stop);
            setDrag(null);
        };
        const drop = () => {
            stop();
            if (to !== null) onMove(from, to > from ? to - 1 : to);
        };
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', drop);
        window.addEventListener('pointercancel', stop);
    };

    const dropClass = (idx) => {
        if (!drag || drag.to === null || drag.to === drag.from || drag.to === drag.from + 1) return '';
        if (drag.to === idx) return ' is-drop-before';
        return drag.to === length && idx === length - 1 ? ' is-drop-after' : '';
    };

    return {
        listProps: (className) => ({ ref: listRef, className: `${className}${drag ? ' is-dragging' : ''}` }),
        itemProps: (idx, className) => ({
            'data-order': idx,
            className: `${className}${drag?.from === idx ? ' is-held' : ''}${dropClass(idx)}`,
        }),
        handleProps: (idx, onOpen) => ({
            onPointerDown: (e) => start(e, idx),
            onClick: () => { if (!wasDragged.current) onOpen(); },
        }),
    };
};

/** The same, in an item's window: for fingers and keyboards. */
export const CmsMoveButtons = ({ index, length, onMove }) => {
    const { t } = useContent();
    return (
        <div className="cms-move-row">
            {[[index - 1, 'earlier'], [index + 1, 'later']].map(([to, label]) => (
                <button key={label} type="button" className="cms-btn cms-btn-sm cms-btn-secondary"
                    disabled={to < 0 || to >= length} onClick={() => onMove(index, to)}>
                    {t(`admin.order.${label}`)}
                </button>
            ))}
        </div>
    );
};

export const CmsOrderHint = () => {
    const { t } = useContent();
    return <p className="cms-order-hint">{t('admin.order.hint')}</p>;
};

/** A small button with only a sign on it, such as the ✕ that removes a row. */
export const CmsIconButton = ({ label, name, icon = '✕', danger = icon === '✕', ...props }) => (
    <button type="button" className={`cms-icon-btn${danger ? ' is-danger' : ''}`} title={label}
        aria-label={name ? `${label}: ${name}` : label} {...props}>
        {icon}
    </button>
);
