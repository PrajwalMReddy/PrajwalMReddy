import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../utils/ContentContext';
import { useKonami } from '../utils/KonamiContext';
import KonamiInfo from './KonamiInfo';
import { closeInfo, setPlatformerLocale, startPlatformer, stopPlatformer } from '../platformer/controller';
import { formatNumber, syncCoinsWithCode } from '../platformer/model';
import { sign } from '../platformer/sprites';
import { TOUCH_PATHS } from '../platformer/touchIcons';
import { pointIn } from '../platformer/turned';
import '../konami-game.css';

// Touch screens get a controller that presses the same keys as a keyboard: directions on the left, and
// what the hero does in a diamond on the right, with the jump at the bottom. Jump climbs and pound goes down, too
const MOVE_KEYS = [
    { code: 'ArrowLeft', label: 'touchLeft', side: 'left', icon: 'left' },
    { code: 'ArrowRight', label: 'touchRight', side: 'right', icon: 'right' }
];
const ACTION_KEYS = [
    { code: 'KeyS', label: 'touchPound', side: 'up', icon: 'pound' },
    { code: 'KeyX', label: 'touchDash', side: 'left', icon: 'dash' },
    { code: 'KeyC', side: 'right' }, // shows and is named after what is in hand
    { code: 'Space', label: 'touchJump', side: 'down', icon: 'jump' }
];

const Icon = ({ name, size }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TOUCH_PATHS[name]}/></svg>
);

const TOUCH_ICONS = Object.fromEntries(Object.entries({
    move: ['left', 'right'], jump: ['jump'], climb: ['jump', 'pound'], dash: ['dash'], pound: ['pound']
}).map(([move, names]) => [move, names.map((name) => <Icon name={name} size={16}/>)]));

/** What the hero has to throw: a fire pot, a spear or a chisel, as the game draws it. */
const InHand = ({ kind, dot }) => {
    const picture = sign(kind);
    return <img className="konami-in-hand" src={picture.toDataURL()} width={picture.width * dot} height={picture.height * dot} alt="" draggable="false"/>;
};

const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));

const DEAD = 10; // pixels around the middle that press nothing

/**
 * Buttons around a middle. The one on the finger's side is pressed, so a thumb can slide from one to the
 * next and needn't be right on it. flat: there are only left and right.
 */
const TouchPad = ({ kind, buttons, flat = false, ability, language, t }) => {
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
        if ((flat ? Math.abs(dx) : Math.hypot(dx, dy)) < DEAD) return null;
        const side = flat || Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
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
                <button key={code} type="button" data-code={code} className={`${side}${down.includes(code) ? ' down-now' : ''}`} aria-label={t(`platformer.${icon ? label : ability.kind}`)}>
                    {icon ? <Icon name={icon} size={24}/> : (
                        <span className={`konami-throw${ability.uses ? '' : ' none'}`}>
                            <InHand kind={ability.kind} dot={2}/>
                            <span>{formatNumber(ability.uses, language)}</span>
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
};

const TouchKeys = ({ shown, ...rest }) => (
    <div className={`konami-touch-keys${shown ? '' : ' away'}`}>
        <TouchPad kind="directions" buttons={MOVE_KEYS} flat {...rest} />
        <TouchPad kind="actions" buttons={ACTION_KEYS} {...rest} />
    </div>
);

// testLevel: play just this level, from the level editor. children: what it puts over the game
const Konami = ({ testLevel = null, children }) => {
    const { t, language } = useContent();
    const { validKonamiCode: code } = useKonami();
    const canvasRef = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [info, setInfo] = useState(false);
    const [ability, setAbility] = useState({ kind: 'bomb', uses: 0 });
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
            onAbility: setAbility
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
            <TouchKeys t={t} language={language} ability={ability} shown={playing} />
            {children}
            {info && <KonamiInfo t={t} language={language} touchIcons={{ ...TOUCH_ICONS, ability: [<InHand kind={ability.kind} dot={1.5}/>] }} onClose={hideInfo} />}
        </div>
    );
};

export default Konami;
