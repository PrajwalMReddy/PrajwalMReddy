import {useEffect, useRef} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useKonami} from '../utils/KonamiContext';

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const TAPS_FROM = CODE.indexOf('b');

const SWIPE = 20; // pixels
const CUT_SHORT = 8; // enough when the browser took the finger over, to scroll
const TAP_TIME = 1000;
const PAUSE = 5000; // longer between two touches starts the code again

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
            } else if (key !== CODE[0]) {
                position.current = 0;
            } else if (position.current !== 2) {
                position.current = 1; // one up too many still leaves two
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
            start = e.touches.length === 1 ? {x: touch.clientX, y: touch.clientY, dx: 0, dy: 0, at: Date.now()} : null;
        }

        // Halfway through the code, a swipe must not reload the page or go back. Any other still scrolls.
        function onTouchMove(e) {
            if (!start) return;
            start.dx = e.touches[0].clientX - start.x;
            start.dy = e.touches[0].clientY - start.y;
            if (position.current < 2 || !e.cancelable) return;
            const next = CODE[position.current];
            const across = Math.abs(start.dx) * 2 >= Math.abs(start.dy); // a finger hardly ever starts out straight
            if (position.current >= TAPS_FROM || (next === 'ArrowDown' ? start.dy > 0 && window.scrollY <= 0 : across)) e.preventDefault();
        }

        function onTouchEnd(e) {
            if (!start || e.touches.length) return;
            const {dx, dy, at} = start;
            const arrow = arrowOf(dx, dy, e.type === 'touchcancel' ? CUT_SHORT : SWIPE);
            start = null;
            last = Date.now();
            if (arrow) {
                enter(arrow);
            } else if (position.current >= TAPS_FROM && e.type === 'touchend' && last - at < TAP_TIME) {
                if (e.cancelable) e.preventDefault(); // not a press on the link under it
                enter(CODE[position.current]);
            }
            // Any other touch is too little to tell, and doesn't count
        }

        const listeners = [[document, 'keydown', onKeyDown, true]];
        // In the game itself, fingers are for playing
        if (!inGame) {
            listeners.push(
                [document, 'touchstart', onTouchStart, {passive: true}],
                [document, 'touchmove', onTouchMove, {passive: false}],
                [document, 'touchend', onTouchEnd, {passive: false}],
                [document, 'touchcancel', onTouchEnd]
            );
        }
        listeners.forEach(([target, ...rest]) => target.addEventListener(...rest));
        return () => listeners.forEach(([target, ...rest]) => target.removeEventListener(...rest));
    }, [navigate, generateNewKonamiCode, off, inGame]);

    return null;
};

export default KonamiListener;
