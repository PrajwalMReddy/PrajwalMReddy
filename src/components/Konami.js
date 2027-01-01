import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../utils/ContentContext';
import { useKonami } from '../utils/KonamiContext';
import KonamiInfo from './KonamiInfo';
import { closeInfo, setPlatformerLocale, startPlatformer, stopPlatformer } from '../platformer/controller';
import { syncCoinsWithCode } from '../platformer/model';
import { TOUCH_PATHS } from '../platformer/touchIcons';
import { pointIn } from '../platformer/turned';
import '../konami-game.css';

// Touch screens get a controller that presses the same keys as a keyboard: directions on the left, and
// what the hero does in a diamond on the right, with the jump at the bottom
const MOVE_KEYS = [
    { code: 'PadUp', label: 'touchUp', side: 'up', icon: 'up' },
    { code: 'ArrowLeft', label: 'touchLeft', side: 'left', icon: 'left' },
    { code: 'ArrowRight', label: 'touchRight', side: 'right', icon: 'right' },
    { code: 'PadDown', label: 'touchDown', side: 'down', icon: 'down' }
];
const ACTION_KEYS = [
    { code: 'KeyS', label: 'touchPound', side: 'up', icon: 'pound' },
    { code: 'KeyX', label: 'touchDash', side: 'left', icon: 'dash' },
    { code: 'KeyC', label: 'touchAbility', side: 'right', icon: 'ability' },
    { code: 'Space', label: 'touchJump', side: 'down', icon: 'jump' }
];

const Icon = ({ name, size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TOUCH_PATHS[name]}/></svg>
);

const TOUCH_ICONS = Object.fromEntries(Object.entries({
    move: ['left', 'right'], jump: ['jump'], climb: ['up', 'down'], dash: ['dash'], pound: ['pound'], ability: ['ability']
}).map(([move, names]) => [move, names.map((name) => <Icon name={name} size={16}/>)]));

const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));

const DEAD = 10; // pixels around the middle that press nothing

/**
 * Four buttons around a middle. The one on the finger's side is pressed, so a thumb can slide from one to the
 * next and needn't be right on it. steady: how much further up than across it must be to leave left and right.
 */
const TouchPad = ({ kind, buttons, steady = 1, t }) => {
    const pressed = useRef(new Map()); // finger to key
    const [down, setDown] = useState([]);

    const press = (finger, code) => {
        const before = pressed.current.get(finger);
        if (before === code) return;
        if (code) pressed.current.set(finger, code);
        else pressed.current.delete(finger);
        if (code) send('keydown', code);
        if (before && ![...pressed.current.values()].includes(before)) send('keyup', before);
        setDown([...pressed.current.values()]);
    };
    const toward = (e) => {
        const pad = e.currentTarget;
        const { x, y } = pointIn(pad, e);
        const dx = x - pad.offsetWidth / 2;
        const dy = y - pad.offsetHeight / 2;
        if (Math.hypot(dx, dy) < DEAD) return null;
        const side = Math.abs(dx) * steady >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
        return buttons.find((button) => button.side === side).code;
    };
    const lift = (e) => press(e.pointerId, null);

    return (
        <div
            className={`konami-touch-pad ${kind}`}
            onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                const code = toward(e);
                if (code) press(e.pointerId, code);
            }}
            onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const code = toward(e);
                if (code) press(e.pointerId, code);
            }}
            onPointerUp={lift}
            onPointerCancel={lift}
            onLostPointerCapture={lift}
            onContextMenu={(e) => e.preventDefault()}
        >
            {buttons.map(({ code, label, side, icon }) => (
                <button key={code} type="button" data-code={code} className={`${side}${down.includes(code) ? ' down-now' : ''}`} aria-label={t(`platformer.${label}`)}>
                    <Icon name={icon} size={24}/>
                </button>
            ))}
        </div>
    );
};

const TouchKeys = ({ t, shown }) => (
    <div className={`konami-touch-keys${shown ? '' : ' away'}`}>
        <TouchPad kind="directions" buttons={MOVE_KEYS} steady={1.6} t={t} />
        <TouchPad kind="actions" buttons={ACTION_KEYS} t={t} />
    </div>
);

// testLevel: play just this level, from the level editor. children: what it puts over the game
const Konami = ({ testLevel = null, children }) => {
    const { t, language } = useContent();
    const { validKonamiCode: code } = useKonami();
    const canvasRef = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [info, setInfo] = useState(false);
    const hideInfo = useCallback(() => {
        closeInfo();
        setInfo(false);
    }, []);

    useEffect(() => {
        if (!testLevel) {
            syncCoinsWithCode(code);
            document.title = t('pageTitles.konami');
        }
        const canvas = canvasRef.current;
        if (!canvas) return;

        startPlatformer(canvas, {
            language,
            t,
            displayText: t('platformer.loading'),
            testLevel,
            onInfo: () => setInfo(true),
            onPlaying: setPlaying
        });

        return () => {
            stopPlatformer();
        };
    }, [code, testLevel]);

    useEffect(() => {
        setPlatformerLocale(language, t);
        if (!testLevel) document.title = t('pageTitles.konami');
    }, [language, t, testLevel]);

    return (
        <div className="konami-game">
            <canvas
                id="konami-canvas"
                ref={canvasRef}
            />
            <TouchKeys t={t} shown={playing} />
            {children}
            {info && <KonamiInfo t={t} language={language} touchIcons={TOUCH_ICONS} onClose={hideInfo} />}
        </div>
    );
};

export default Konami;
