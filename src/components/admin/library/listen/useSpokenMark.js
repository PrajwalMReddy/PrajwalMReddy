import { useCallback, useEffect, useRef } from 'react';

const NAME = 'library-spoken'; // ::highlight() in admin-library.css
const SPARE = 24; // pixels kept free around the sentence

const placeIn = (div, offset) => {
    const node = div.firstChild;
    return node?.nodeType === Node.TEXT_NODE ? [node, Math.min(offset, node.length)] : [div, 0];
};

/**
 * Marks the sentence being read aloud and keeps it in view, unless the reader has moved to another place.
 * Returns { mark(ranges), show(ranges, page), redraw() }; call redraw when pdf.js has drawn a page's text.
 */
export function useSpokenMark(viewerRef, containerRef) {
    const current = useRef(null);
    const pending = useRef(false); // the next sentence, or this one once its page is drawn, is to be brought into view

    const rangesOnScreen = useCallback(() => (current.current || []).flatMap(([page, first, from, last, to]) => {
        // pdf.js keeps the element of every text item here, for its own search
        const divs = viewerRef.current?.getPageView(page - 1)?._textHighlighter?.textDivs;
        if (!divs?.[first]?.isConnected || !divs[last]) return [];
        const range = new Range();
        range.setStart(...placeIn(divs[first], from));
        range.setEnd(...placeIn(divs[last], to));
        return [range];
    }), [viewerRef]);

    const view = () => {
        const container = containerRef.current;
        const box = container.getBoundingClientRect();
        const bar = (name) => parseFloat(getComputedStyle(container).getPropertyValue(name)) || 0;
        return { top: box.top + bar('--bar-top'), bottom: box.bottom - bar('--bar-bottom') };
    };
    const isInView = (range) => {
        const rect = range.getBoundingClientRect();
        const { top, bottom } = view();
        return rect.bottom > top && rect.top < bottom;
    };

    const bringIntoView = useCallback((ranges) => {
        const rect = ranges[0].getBoundingClientRect();
        const { top, bottom } = view();
        if (rect.top >= top + SPARE && rect.bottom <= bottom - SPARE) return;
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        containerRef.current.scrollBy({ top: rect.top - top - (bottom - top) / 4, behavior: calm ? 'instant' : 'smooth' });
    }, [containerRef]);

    const draw = useCallback(() => {
        const ranges = rangesOnScreen();
        if (globalThis.CSS?.highlights) {
            if (ranges.length) CSS.highlights.set(NAME, new Highlight(...ranges));
            else CSS.highlights.delete(NAME);
        }
        return ranges;
    }, [rangesOnScreen]);

    useEffect(() => () => { globalThis.CSS?.highlights?.delete(NAME); }, []);

    const redraw = useCallback(() => {
        const ranges = draw();
        if (!pending.current || !ranges.length) return;
        pending.current = false;
        bringIntoView(ranges);
    }, [draw, bringIntoView]);

    const show = useCallback((ranges, page) => {
        if (ranges) current.current = ranges;
        const drawn = draw();
        if (drawn.length) {
            bringIntoView(drawn);
            return;
        }
        pending.current = true;
        const viewer = viewerRef.current;
        if (viewer && page && viewer.currentPageNumber !== page) viewer.currentPageNumber = page;
    }, [draw, bringIntoView, viewerRef]);

    const mark = useCallback((ranges) => {
        const before = rangesOnScreen();
        const following = pending.current || before.some(isInView);
        current.current = ranges;
        const drawn = draw();
        pending.current = following && !drawn.length;
        if (!ranges || !following) return;
        if (drawn.length) bringIntoView(drawn);
        else show(ranges, ranges[0][0]);
    }, [rangesOnScreen, draw, bringIntoView, show]);

    return { mark, show, redraw };
}
