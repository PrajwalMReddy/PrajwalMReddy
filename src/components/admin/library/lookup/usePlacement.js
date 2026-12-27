import { useEffect, useLayoutEffect, useState } from 'react';
import { dockAtTop, placeBeside } from '../../../../utils/placeBeside';

const TOUCH = '(pointer: coarse)';
const pixels = (value) => (value === undefined ? 'auto' : `${Math.round(value)}px`);

const useTouch = () => {
    const [touch, setTouch] = useState(() => window.matchMedia(TOUCH).matches);
    useEffect(() => {
        const query = window.matchMedia(TOUCH);
        const onChange = () => setTouch(query.matches);
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);
    return touch;
};

/** Keeps the card beside the selected text, or on touch screens at the edge of the view. open: an answer is shown. */
export const usePlacement = (cardRef, containerRef, range, open) => {
    const touch = useTouch();

    useLayoutEffect(() => {
        const card = cardRef.current;
        const container = containerRef.current;
        card.classList.toggle('is-docked', touch);
        if (touch) {
            Object.assign(card.style, { left: '', top: '', bottom: '', maxHeight: '' });
            card.classList.remove('is-hidden', 'is-above');
            card.classList.toggle('is-at-top', dockAtTop(range.getBoundingClientRect(), container.getBoundingClientRect(), card.offsetHeight));
            return undefined;
        }
        card.classList.remove('is-at-top');
        const place = () => {
            const { hidden, above, left, top, bottom, maxHeight } = placeBeside(range.getBoundingClientRect(), container.getBoundingClientRect(), card.offsetWidth);
            card.classList.toggle('is-hidden', Boolean(hidden));
            if (hidden) return;
            card.classList.toggle('is-above', above);
            Object.assign(card.style, { left: pixels(left), top: pixels(top), bottom: pixels(bottom), maxHeight: pixels(maxHeight) });
        };
        place();
        container.addEventListener('scroll', place, { passive: true });
        const resize = new ResizeObserver(place);
        resize.observe(container);
        resize.observe(container.firstElementChild); // zooming
        return () => {
            container.removeEventListener('scroll', place);
            resize.disconnect();
        };
    }, [cardRef, containerRef, range, touch]);

    // On touch screens an open answer takes up to half of the view: the page moves so that the text is in the other half
    useEffect(() => {
        if (!touch || !open) return;
        const container = containerRef.current;
        const view = container.getBoundingClientRect();
        const text = range.getBoundingClientRect();
        const half = view.top + view.height / 2;
        const top = cardRef.current.classList.contains('is-at-top')
            ? Math.min(0, text.top - half - 16)
            : Math.max(0, Math.min(text.bottom - half + 16, text.top - view.top - 16));
        if (top) container.scrollBy({ top, behavior: 'smooth' });
    }, [cardRef, containerRef, range, touch, open]);
};
