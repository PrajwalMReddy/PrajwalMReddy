import { useEffect, useState } from 'react';
import { tidySelection } from '../../../../utils/selectedText';

const SETTLE_MS = 250; // after the keyboard or a phone's handles last moved the selection

const elementOf = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);

/** A drag that ended outside the PDF selects the rest of the site too: it is cut to the page it began on. */
const keepOnPage = (selection, container) => {
    const { anchorNode, anchorOffset, focusNode } = selection;
    if (!container.contains(anchorNode) || container.contains(focusNode)) return;
    const words = elementOf(anchorNode).closest('.textLayer');
    if (!words) return;
    const range = selection.getRangeAt(0);
    const backwards = range.endContainer === anchorNode && range.endOffset === anchorOffset;
    selection.setBaseAndExtent(anchorNode, anchorOffset, words, backwards ? 0 : words.childNodes.length);
};

/** On a scanned page a selection made with the mouse grows to whole words: their letters' places are guesses. */
const toWholeWords = (selection) => {
    const range = selection.getRangeAt(0);
    const wordAt = (node) => (node.nodeType === Node.TEXT_NODE ? node.parentElement.closest('.textLayer.is-scanned > span') : null);
    const first = wordAt(range.startContainer);
    const last = wordAt(range.endContainer);
    const start = first && range.startOffset < first.textContent.trimEnd().length ? 0 : range.startOffset;
    const end = last && range.endOffset > 0 ? last.textContent.trimEnd().length : range.endOffset;
    if (start === range.startOffset && end === range.endOffset) return;
    const backwards = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset;
    const ends = [[range.startContainer, start], [range.endContainer, end]];
    const [from, to] = backwards ? ends.reverse() : ends;
    selection.setBaseAndExtent(...from, ...to);
};

/**
 * The range from the first letter selected to the last. The browser's own may also take in elements that hold no
 * text, or the very start of the next line, and its box is then larger than what is highlighted. null: no letters.
 */
const lettersOf = (range) => {
    const root = range.commonAncestorContainer;
    const letters = document.createRange();
    let found = false;
    const add = (node) => {
        const from = node === range.startContainer ? range.startOffset : 0;
        const to = node === range.endContainer ? range.endOffset : node.length;
        const text = node.data.slice(from, to);
        if (!text.trim()) return;
        if (!found) letters.setStart(node, from + text.length - text.trimStart().length);
        letters.setEnd(node, from + text.trimEnd().length);
        found = true;
    };
    if (root.nodeType === Node.TEXT_NODE) add(root);
    else {
        const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (nodes.nextNode()) if (range.intersectsNode(nodes.currentNode)) add(nodes.currentNode);
    }
    return found ? letters : null;
};

/**
 * [selected, selecting]: the text selected in the PDF, as { text, range }, or null, and whether the mouse is
 * selecting right now. toolsRef is the card shown for it: using the card leaves the selection as it is, even on phones,
 * which drop it when a button is pressed.
 */
export const usePdfSelection = (containerRef, toolsRef) => {
    const [selected, setSelected] = useState(null);
    const [selecting, setSelecting] = useState(false);

    useEffect(() => {
        const container = containerRef.current;
        const inTools = (node) => Boolean(node && toolsRef.current?.contains(node));
        let timer = null;
        let dragging = false;
        let mouseReleased = false; // since the selection was last read
        let usingTools = false; // whether the card is what was last pressed

        const read = () => {
            const madeByMouse = mouseReleased;
            mouseReleased = false;
            const selection = window.getSelection();
            if (inTools(selection.anchorNode) || (selection.isCollapsed && usingTools)) return;
            if (!selection.isCollapsed) keepOnPage(selection, container);
            if (madeByMouse && !selection.isCollapsed && container.contains(selection.anchorNode)) toWholeWords(selection);
            const whole = selection.isCollapsed ? null : selection.getRangeAt(0);
            const range = whole && container.contains(whole.commonAncestorContainer) ? lettersOf(whole) : null;
            setSelected(range && { text: tidySelection(selection.toString()), range });
            setSelecting(false);
        };
        const readAfter = (ms) => {
            clearTimeout(timer);
            timer = setTimeout(read, ms);
        };

        const onPointerDown = (e) => {
            usingTools = inTools(e.target);
            // Not the scroll bar, which is the container's own
            dragging = e.pointerType === 'mouse' && e.button === 0 && container.querySelector('.pdfViewer').contains(e.target);
            if (dragging) setSelecting(true);
        };
        const onPointerUp = () => {
            if (!dragging) return;
            dragging = false;
            mouseReleased = true;
            readAfter(0); // once pdf.js has put its own elements back
        };
        const onSelectionChange = () => !dragging && readAfter(SETTLE_MS);
        const onClick = () => window.getSelection().isCollapsed && setSelected(null);
        const onKeyDown = (e) => {
            if (!inTools(e.target)) usingTools = false;
            if (e.key !== 'Escape' || !toolsRef.current) return;
            e.preventDefault();
            e.stopImmediatePropagation(); // Escape also leaves full screen
            window.getSelection().removeAllRanges();
            setSelected(null);
        };

        document.addEventListener('selectionchange', onSelectionChange);
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('pointerup', onPointerUp, true);
        document.addEventListener('pointercancel', onPointerUp, true);
        window.addEventListener('keydown', onKeyDown, true);
        container.addEventListener('click', onClick);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('selectionchange', onSelectionChange);
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('pointerup', onPointerUp, true);
            document.removeEventListener('pointercancel', onPointerUp, true);
            window.removeEventListener('keydown', onKeyDown, true);
            container.removeEventListener('click', onClick);
        };
    }, [containerRef, toolsRef]);

    return [selected, selecting];
};
