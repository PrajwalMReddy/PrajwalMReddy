// Where the card beside selected text goes. Boxes are { left, top, right, bottom } in the same coordinates;
// the answer is relative to the view.

const EDGE = 8; // between the card and the text, and the card and the view's edge
const MOST = 420;
const COMFORTABLE = 300; // enough height for an answer
const LEAST = 160;

/**
 * Below the text, or above it where there is more room. It depends on the room and never on what the card
 * holds, so the card stays where it is when an answer opens.
 * { hidden } when the text is out of view, else { above, left, maxHeight } and either top or bottom.
 */
export function placeBeside(text, view, width) {
    if (text.right <= text.left || text.bottom <= view.top || text.top >= view.bottom) return { hidden: true };
    const height = view.bottom - view.top;
    const roomAbove = text.top - view.top - EDGE * 2;
    const roomBelow = view.bottom - text.bottom - EDGE * 2;
    const middle = (Math.max(text.left, view.left) + Math.min(text.right, view.right)) / 2 - view.left;
    const left = Math.max(EDGE, Math.min(middle - width / 2, view.right - view.left - width - EDGE));

    // The selection fills the view: over its end
    if (Math.max(roomAbove, roomBelow) < LEAST) return { above: true, left, bottom: EDGE, maxHeight: Math.min(MOST, height / 2) };
    const above = roomBelow < COMFORTABLE && roomAbove > roomBelow;
    return above
        ? { above, left, bottom: view.bottom - text.top + EDGE, maxHeight: Math.min(MOST, roomAbove) }
        : { above, left, top: text.bottom - view.top + EDGE, maxHeight: Math.min(MOST, roomBelow) };
}

/**
 * On touch screens the card keeps to the view's bottom, away from the phone's own menu beside the text. It goes
 * to the top only when it would cover the text, and there is room above for both it and that menu.
 */
export function dockAtTop(text, view, height) {
    const PHONE_MENU = 110; // with the selection's handles
    return view.bottom - text.bottom < height + EDGE * 2 && text.top - view.top > height + EDGE * 2 + PHONE_MENU;
}
