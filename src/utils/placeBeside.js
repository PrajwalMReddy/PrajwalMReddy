// Where the card beside selected text goes. Boxes are { left, top, right, bottom } in the window.

const EDGE = 8; // between the card and the text, and the card and the window's edge
const MOST = 420;
const COMFORTABLE = 300; // enough height for an answer
const LEAST = 120;

/**
 * Just below the text and centred on it, or just above where there is more room. view is the part of the PDF
 * that is on screen; the card may reach over what is around it, so the room is the window's. It never depends
 * on what the card holds, so the card stays where it is when an answer opens.
 * { hidden } when the text is out of view, else { above, left, maxHeight } and either top or bottom, each
 * measured from that edge of the window.
 */
export function placeBeside(text, view, window, width) {
    const seen = {
        left: Math.max(text.left, view.left), right: Math.min(text.right, view.right),
        top: Math.max(text.top, view.top), bottom: Math.min(text.bottom, view.bottom),
    };
    if (seen.right <= seen.left || seen.bottom <= seen.top) return { hidden: true };
    const left = Math.max(EDGE, Math.min((seen.left + seen.right - width) / 2, window.width - width - EDGE));

    // Only beside an end of the selection that can be seen
    const roomAbove = text.top >= view.top ? text.top - EDGE * 2 : 0;
    const roomBelow = text.bottom <= view.bottom ? window.height - text.bottom - EDGE * 2 : 0;
    const room = Math.max(roomAbove, roomBelow);
    if (room < LEAST) {
        // The selection fills the view: over its last lines
        return { above: true, left, bottom: window.height - seen.bottom + EDGE, maxHeight: Math.min(MOST, (seen.bottom - seen.top) / 2) };
    }
    const above = roomBelow < COMFORTABLE && roomAbove > roomBelow;
    return above
        ? { above, left, bottom: window.height - text.top + EDGE, maxHeight: Math.min(MOST, roomAbove) }
        : { above, left, top: text.bottom + EDGE, maxHeight: Math.min(MOST, roomBelow) };
}

/**
 * On touch screens the card keeps to the view's bottom, away from the phone's own menu beside the text. It goes
 * to the top only when it would cover the text, and there is room above for both it and that menu.
 */
export function dockAtTop(text, view, height) {
    const PHONE_MENU = 110; // with the selection's handles
    return view.bottom - text.bottom < height + EDGE * 2 && text.top - view.top > height + EDGE * 2 + PHONE_MENU;
}
