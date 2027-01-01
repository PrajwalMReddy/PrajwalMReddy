import {useEffect, useRef} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useKonami} from '../utils/KonamiContext';

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const TAPS_FROM = CODE.indexOf('b');

const SWIPE = 30; // pixels
const TAP = 10;
const TAP_TIME = 400;
const PAUSE = 3000; // longer between two touches starts the code again

/** Which arrow a finger drew, or null. */
const arrowOf = (dx, dy, least) => {
    const [across, along] = [Math.abs(dx), Math.abs(dy)];
    if (Math.max(across, along) < least) return null;
    if (across > along) return dx < 0 ? 'ArrowLeft' : 'ArrowRight';
    return dy < 0 ? 'ArrowUp' : 'ArrowDown';
};

// The code opens the game from any public page: on a keyboard, or on a touch screen with a swipe for
// each arrow and a tap each for B and A. On admin pages it does nothing; there the level editor has
// its own Play level button.
const KonamiListener = () => {
    const position = useRef(0);
    const navigate = useNavigate();
    const {generateNewKonamiCode} = useKonami();
    const {pathname} = useLocation();
    const off = /^\/admin(\/|$)/.test(pathname);
    const inGame = pathname.startsWith('/konami-');

    useEffect(() => {
        position.current = 0;
        if (off) return undefined;

        function enter(key) {
            if (key === CODE[position.current]) {
                position.current++;
                if (position.current === CODE.length) {
                    const code = generateNewKonamiCode();
                    navigate(`/konami-${code}`);
                    position.current = 0;
                }
            } else {
                position.current = (key === CODE[0]) ? 1 : 0;
            }
        }

        function onKeyDown(e) {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            enter(e.key);
        }

        let start = null;
        let last = 0;

        function onTouchStart(e) {
            if (Date.now() - last > PAUSE) position.current = 0;
            const [touch] = e.touches;
            start = e.touches.length === 1 ? {x: touch.clientX, y: touch.clientY, at: Date.now()} : null;
        }

        // Halfway through the code, a swipe must not reload the page or go back. Any other still scrolls.
        function onTouchMove(e) {
            if (!start || position.current < 2 || !e.cancelable) return;
            const arrow = arrowOf(e.touches[0].clientX - start.x, e.touches[0].clientY - start.y, 1);
            if (arrow !== CODE[position.current]) return;
            if (arrow !== 'ArrowDown' || window.scrollY <= 0) e.preventDefault();
        }

        function onTouchEnd(e) {
            if (!start || e.touches.length) return;
            const [touch] = e.changedTouches;
            const [dx, dy] = [touch.clientX - start.x, touch.clientY - start.y];
            const tapped = Math.hypot(dx, dy) < TAP && Date.now() - start.at < TAP_TIME;
            start = null;
            last = Date.now();
            if (tapped && position.current >= TAPS_FROM) {
                if (e.cancelable) e.preventDefault(); // not a press on the link under it
                enter(CODE[position.current]);
            } else {
                enter(arrowOf(dx, dy, SWIPE));
            }
        }

        const listeners = [[document, 'keydown', onKeyDown, true]];
        // In the game itself, fingers are for playing
        if (!inGame) {
            listeners.push(
                [document, 'touchstart', onTouchStart, {passive: true}],
                [document, 'touchmove', onTouchMove, {passive: false}],
                [document, 'touchend', onTouchEnd, {passive: false}]
            );
        }
        listeners.forEach(([target, ...rest]) => target.addEventListener(...rest));
        return () => listeners.forEach(([target, ...rest]) => target.removeEventListener(...rest));
    }, [navigate, generateNewKonamiCode, off, inGame]);

    return null;
};

export default KonamiListener;
