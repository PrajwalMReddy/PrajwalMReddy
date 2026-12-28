import { useEffect, useLayoutEffect, useState } from 'react';
import { dockAtTop, placeBeside } from '../../../../utils/placeBeside';
import { useMediaQuery } from '../../../../utils/useMediaQuery';

const TOUCH = '(pointer: coarse)';
const MARGIN = 16; // left around the text when the page moves for an answer

/** The part of the PDF that no bar lies over (see useReadingBars). */
const clearOfBars = (container) => {
    const { left, top, right, bottom } = container.getBoundingClientRect();
    if (container.closest('.bars-hidden')) return { left, top, right, bottom };
    const style = getComputedStyle(container);
    const bar = (name) => parseFloat(style.getPropertyValue(name)) || 0;
    return { left, top: top + bar('--bar-top'), right, bottom: bottom - bar('--bar-bottom') };
};

/** The part of it that is on screen. */
const onScreen = (container, { width, height }) => {
    const { left, top, right, bottom } = clearOfBars(container);
    return { left: Math.max(0, left), top: Math.max(0, top), right: Math.min(width, right), bottom: Math.min(height, bottom) };
};

/**
 * Where the card goes, as attributes for it: beside the selected text, or on touch screens at an edge of the
 * view. open: an answer is shown.
 */
export const usePlacement = (cardRef, containerRef, range, open) => {
    const touch = useMediaQuery(TOUCH);
    const [placement, setPlacement] = useState({ className: 'is-hidden' });

    useLayoutEffect(() => {
        const card = cardRef.current;
        const container = containerRef.current;
        // Above everything else on the page, the site's header too
        if (!touch) card.showPopover?.();
        const place = () => {
            const text = range.getBoundingClientRect();
            if (touch) {
                const atTop = dockAtTop(text, clearOfBars(container), card.offsetHeight);
                setPlacement({ className: atTop ? 'is-docked is-at-top' : 'is-docked' });
                return;
            }
            const size = { width: document.documentElement.clientWidth, height: window.innerHeight };
            const { hidden, above, ...style } = placeBeside(text, onScreen(container, size), size, card.offsetWidth);
            setPlacement(hidden ? { className: 'is-hidden' } : { className: above ? 'is-above' : '', style });
        };
        place();
        const resize = new ResizeObserver(place);
        resize.observe(container);
        resize.observe(container.querySelector('.pdfViewer')); // zooming
        if (!touch) {
            // Of the PDF, and of the page around it
            window.addEventListener('scroll', place, { passive: true, capture: true });
            window.addEventListener('resize', place);
        }
        return () => {
            resize.disconnect();
            window.removeEventListener('scroll', place, { capture: true });
            window.removeEventListener('resize', place);
        };
    }, [cardRef, containerRef, range, touch]);

    // On touch screens an open answer takes up to half of the view: the page moves so that the text is in the other half
    const atTop = placement.className.includes('is-at-top');
    useEffect(() => {
        if (!touch || !open) return;
        const container = containerRef.current;
        const view = container.getBoundingClientRect();
        const text = range.getBoundingClientRect();
        const half = view.top + view.height / 2;
        const top = atTop
            ? Math.min(0, text.top - half - MARGIN)
            : Math.max(0, Math.min(text.bottom - half + MARGIN, text.top - view.top - MARGIN));
        if (top) container.scrollBy({ top, behavior: 'smooth' });
    }, [containerRef, range, touch, open, atTop]);

    return { ...placement, popover: touch ? undefined : 'manual' };
};
