// On a touch screen the game always lies sideways. Where the screen itself is upright (the phone keeps it so,
// or it is not turned yet), konami-game.css turns the whole game a quarter to the right.
const TURNED = '(pointer: coarse) and (orientation: portrait)'; // as in konami-game.css

/** Where a pointer is in an element of the game, from its top left corner as the player sees it. */
export function pointIn(element, { clientX, clientY }) {
    const box = element.getBoundingClientRect();
    return window.matchMedia(TURNED).matches
        ? { x: clientY - box.top, y: box.right - clientX }
        : { x: clientX - box.left, y: clientY - box.top };
}
