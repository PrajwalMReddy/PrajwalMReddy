import { useEffect, useLayoutEffect } from 'react';

const ENOUGH = 24; // pixels scrolled one way before the bars go or come back
const STILL_SCROLLING = 250; // ms; a flick goes on by itself after the finger has left
const LINGER = 1000; // ms the bars stay once the reader scrolls down

/**
 * The bars above and below a PDF that fills the screen lie over the pages. They go a moment after the reader
 * scrolls down and come back at once on scrolling up, as in Safari on a phone. Only the reader's own scrolling counts, so turning a
 * page with the buttons or zooming leaves them.
 * Their heights are --bar-top and --bar-bottom on the element around the pages (see admin-library.css).
 */
export const useReadingBars = ({ active, id, containerRef, toolbarRef, controlsRef, onHidden }) => {
    useLayoutEffect(() => {
        if (!active) return undefined;
        const { style } = containerRef.current.closest('.library-pdf');
        const bars = { '--bar-top': toolbarRef.current, '--bar-bottom': controlsRef.current };
        const measure = () => Object.entries(bars).forEach(([name, bar]) => style.setProperty(name, `${bar.offsetHeight}px`));
        measure();
        const resize = new ResizeObserver(measure);
        Object.values(bars).forEach((bar) => resize.observe(bar, { box: 'border-box' }));
        return () => {
            resize.disconnect();
            Object.keys(bars).forEach((name) => style.removeProperty(name));
        };
    }, [active, containerRef, toolbarRef, controlsRef]);

    useEffect(() => {
        if (!active) return undefined;
        const container = containerRef.current;
        const bars = [toolbarRef.current, controlsRef.current];
        let last = container.scrollTop;
        let turnedAt = last;
        let down = false;
        let scrolledAt = 0; // when the reader last scrolled
        let leaving = 0; // the timer that hides the bars
        const show = () => {
            clearTimeout(leaving);
            leaving = 0;
            onHidden(false);
        };
        const hideSoon = () => {
            leaving ||= setTimeout(() => onHidden(true), LINGER);
        };
        show();

        const onInput = (e) => {
            const zooming = e.ctrlKey || e.metaKey || e.touches?.length > 1;
            scrolledAt = zooming ? 0 : performance.now();
        };
        const onScroll = () => {
            // A phone lets the page go past its ends and springs back
            const end = container.scrollHeight - container.clientHeight;
            const top = Math.max(0, Math.min(end, container.scrollTop));
            const byReader = performance.now() - scrolledAt < STILL_SCROLLING;
            if (byReader) scrolledAt = performance.now();
            if (!byReader || top === last) {
                last = top;
                turnedAt = top;
                return;
            }
            if (top > last !== down) {
                down = top > last;
                turnedAt = last;
            }
            last = top;
            const typing = bars.some((bar) => bar.contains(document.activeElement)) && document.activeElement.tagName === 'INPUT';
            if (top < bars[0].offsetHeight || top > end - ENOUGH || typing) show();
            else if (Math.abs(top - turnedAt) > ENOUGH) {
                if (down) hideSoon();
                else show();
            }
        };
        const onFocus = (e) => e.target.matches(':focus-visible') && show();

        const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
        inputs.forEach((name) => container.addEventListener(name, onInput, { passive: true }));
        container.addEventListener('scroll', onScroll, { passive: true });
        bars.forEach((bar) => bar.addEventListener('focusin', onFocus));
        return () => {
            inputs.forEach((name) => container.removeEventListener(name, onInput));
            container.removeEventListener('scroll', onScroll);
            bars.forEach((bar) => bar.removeEventListener('focusin', onFocus));
            show();
        };
    }, [active, id, containerRef, toolbarRef, controlsRef, onHidden]);
};
