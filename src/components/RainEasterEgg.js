import React, {useEffect, useRef, useState} from 'react';
import {useLocation} from 'react-router-dom';
import {translations} from '../locales';

// Easter egg: type "rain" or "male" (ಮಳೆ) on any public page, in either language, and a short Malenadu shower falls.
// The words are each language's `rainWord` in src/locales/konami.js.
// No sound; skipped on admin pages, while typing in a field, and when the device asks for less motion.
const WORDS = [...new Set(
    Object.values(translations).map((l) => (l.rainWord || '').toLowerCase()).filter(Boolean)
)];
const LONGEST = Math.max(0, ...WORDS.map((w) => w.length));
const DURATION_MS = 10000;
const FADE_MS = 1500;

const isTypingTarget = (el) =>
    el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// Where the rain starts: just under the menu's laterite and brass band, so drops fall
// out of that line rather than out of the top of the window. Phones draw the band on
// a fixed strip (68px plus a 3px band, see site.css).
const BAND_PX = 5;
const PHONE_STRIP_PX = 71;
const rainTop = () => {
    if (window.innerWidth <= 768) return PHONE_STRIP_PX;
    const nav = document.getElementById('nav-div');
    return nav ? Math.max(0, nav.getBoundingClientRect().bottom) + BAND_PX : 0;
};

const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const RainEasterEgg = () => {
    const {pathname} = useLocation();
    const [raining, setRaining] = useState(false);
    const canvasRef = useRef(null);
    const typedRef = useRef('');
    const onAdmin = pathname.startsWith('/admin');

    useEffect(() => {
        if (onAdmin) return undefined;
        const onKeyDown = (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey || isTypingTarget(e.target)) return;
            if (typeof e.key !== 'string' || e.key.length !== 1) return;
            typedRef.current = (typedRef.current + e.key.toLowerCase()).slice(-LONGEST);
            if (WORDS.some((w) => typedRef.current.endsWith(w))) {
                typedRef.current = '';
                if (!prefersReducedMotion()) setRaining(true);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onAdmin]);

    useEffect(() => {
        if (!raining) return undefined;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const root = document.getElementById('app-root') || document.body;
        const styles = getComputedStyle(root);
        const dark = document.body.classList.contains('dark-mode');
        const color = (styles.getPropertyValue(dark ? '--g-mist' : '--g-ink').trim()) || (dark ? '#B9C8C4' : '#15303A');

        let width = 0;
        let height = 0;
        const resize = () => {
            const dpr = window.devicePixelRatio || 1;
            const top = rainTop();
            canvas.style.top = `${top}px`;
            canvas.style.height = `${window.innerHeight - top}px`;
            width = window.innerWidth;
            height = window.innerHeight - top;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener('resize', resize);
        // The menu is sticky, so its line only moves while the page scrolls up to it.
        const onScroll = () => { if (Math.abs(rainTop() - parseFloat(canvas.style.top)) > 0.5) resize(); };
        window.addEventListener('scroll', onScroll, {passive: true});

        const count = Math.round(Math.min(220, (width * height) / 6000));
        const drops = Array.from({length: count}, () => ({
            x: Math.random() * (width + 200) - 100,
            y: Math.random() * -height * 0.6,
            len: 10 + Math.random() * 16,
            speed: 9 + Math.random() * 8,
            alpha: 0.15 + Math.random() * 0.3,
        }));

        const start = performance.now();
        let frame;
        const draw = (now) => {
            const elapsed = now - start;
            const fade = elapsed > DURATION_MS - FADE_MS
                ? Math.max(0, (DURATION_MS - elapsed) / FADE_MS)
                : Math.min(1, elapsed / 600);
            ctx.clearRect(0, 0, width, height);
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.2;
            ctx.lineCap = 'round';
            for (const d of drops) {
                d.y += d.speed;
                d.x -= d.speed * 0.18;
                if (d.y - d.len > height) {
                    d.y = -d.len - Math.random() * 60;
                    d.x = Math.random() * (width + 200) - 100;
                }
                ctx.globalAlpha = d.alpha * fade;
                ctx.beginPath();
                ctx.moveTo(d.x, d.y);
                ctx.lineTo(d.x + d.len * 0.18, d.y - d.len);
                ctx.stroke();
            }
            if (elapsed < DURATION_MS) frame = requestAnimationFrame(draw);
            else setRaining(false);
        };
        frame = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', resize);
            window.removeEventListener('scroll', onScroll);
        };
    }, [raining]);

    if (!raining || onAdmin) return null;
    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            style={{position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 9999}}
        />
    );
};

export default RainEasterEgg;
