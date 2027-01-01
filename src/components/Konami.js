import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../utils/ContentContext';
import { useKonami } from '../utils/KonamiContext';
import KonamiInfo from './KonamiInfo';
import { closeInfo, setPlatformerLocale, startPlatformer, stopPlatformer } from '../platformer/controller';
import { syncCoinsWithCode } from '../platformer/model';
import '../konami-game.css';

// Touch screens get buttons that press the same keys as a keyboard: moving on the left, the rest on the right
const MOVE_KEYS = [
    { code: 'ArrowLeft', label: 'touchLeft', path: 'M15 4l-8 8 8 8' },
    { code: 'ArrowRight', label: 'touchRight', path: 'M9 4l8 8-8 8' }
];
const ACTION_KEYS = [
    { code: 'KeyS', label: 'touchPound', path: 'M12 3v13M6 11l6 6 6-6M4 21h16' },
    { code: 'KeyC', label: 'touchAbility', path: 'M11 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15 8l4-4M19 4h2' },
    { code: 'KeyX', label: 'touchDash', path: 'M4 5l7 7-7 7M12 5l7 7-7 7' },
    { code: 'Space', label: 'touchJump', path: 'M12 21V5M5 11l7-7 7 7' }
];

const Arrow = ({ path, size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
);

const [POUND, ABILITY, DASH, JUMP] = ACTION_KEYS.map(({ path }) => <Arrow path={path} size={16}/>);
const TOUCH_ICONS = {
    move: MOVE_KEYS.map(({ path }) => <Arrow path={path} size={16}/>),
    jump: [JUMP], climb: [JUMP], dash: [DASH], pound: [POUND], ability: [ABILITY]
};

const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));

/** Buttons a thumb can slide across: what is under it is pressed, and a little outside still counts. */
const TouchPad = ({ buttons, t }) => {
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
    const under = (e) => {
        const button = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-code]');
        return button && e.currentTarget.contains(button) ? button.dataset.code : null;
    };
    const lift = (e) => press(e.pointerId, null);

    return (
        <div
            className="konami-touch-pad"
            onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                const code = under(e);
                if (code) press(e.pointerId, code);
            }}
            onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const code = under(e);
                if (code) press(e.pointerId, code);
            }}
            onPointerUp={lift}
            onPointerCancel={lift}
            onLostPointerCapture={lift}
            onContextMenu={(e) => e.preventDefault()}
        >
            {buttons.map(({ code, label, path }) => (
                <button key={code} type="button" data-code={code} className={down.includes(code) ? 'down' : ''} aria-label={t(`platformer.${label}`)}>
                    <Arrow path={path} size={26}/>
                </button>
            ))}
        </div>
    );
};

const TouchKeys = ({ t, box, shown }) => (
    <div className={`konami-touch-keys${shown ? '' : ' away'}`} ref={box}>
        <TouchPad buttons={MOVE_KEYS} t={t} />
        <TouchPad buttons={ACTION_KEYS} t={t} />
    </div>
);

// testLevel: play just this level, from the level editor
const Konami = ({ testLevel = null }) => {
    const { t, language } = useContent();
    const { validKonamiCode: code } = useKonami();
    const canvasRef = useRef(null);
    const padsRef = useRef(null);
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
            onPlaying: setPlaying,
            // Nothing where there is no touch screen
            padHeight: () => (padsRef.current?.offsetHeight ? canvas.clientHeight - padsRef.current.offsetTop : 0)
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
        <div className="konami-stage">
            <canvas
                id="konami-canvas"
                ref={canvasRef}
            />
            <TouchKeys t={t} box={padsRef} shown={playing} />
            {info && <KonamiInfo t={t} language={language} touchIcons={TOUCH_ICONS} onClose={hideInfo} />}
        </div>
    );
};

export default Konami;
