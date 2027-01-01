// Starts and stops the game, and reads the keyboard and pointer. The rules are in physics.js.
import { sound } from './audio';
import { tStatic } from '../locales';
import {
    finishRun, gameState, initInfiniteMode, loadBest, loadLevel, player, readProgress, resetRun, resizeWorld, restoreRun, setPlatformerLocale, setView
} from './model';
import { BUFFER_STEPS, keys, startDash, startPound, updatePhysics, useAbility } from './physics';
import { draw } from './view';
import { loadFonts } from './lettering';
import { pointIn } from './turned';

export { setPlatformerLocale };

const STEP = 1000 / 60;
// So that a jump pressed at the last moment doesn't skip the result
const END_PAUSE_STEPS = 40;

let animFrameId = null;
let canvasRef = null;
let ctxRef = null;
let displayTextRef = '';
let onInfoRef = null;
let onPlayingRef = null;
let onAbilityRef = null;
let shownAbility = '';
let wasPlaying = null;
let fullScreenNext = false;
let listeners = [];
let lastTime = 0;
let owed = 0;

function setHovered(name) {
    gameState.hoveredButton = name;
    if (canvasRef) canvasRef.style.cursor = name ? 'pointer' : 'default';
}

// So that a jump at the end of a level doesn't turn the page
const STORY_PAUSE = 500;

function resume() {
    if (gameState.story && Date.now() - gameState.storyAt < STORY_PAUSE) return;
    Object.assign(gameState, { paused: false, story: false });
}

/** A new run: the score starts again. */
function restart({ infinite = gameState.isInfinite, level = gameState.currentLevelIdx, reward = false } = {}) {
    finishRun();
    resetRun();
    setHovered(null);
    gameState.welcome = null;
    if (infinite) initInfiniteMode(reward);
    else loadLevel(level);
}

/** On from the level where the last visit ended, with its story again. */
function continueRun() {
    const { index, run } = gameState.welcome;
    resetRun();
    restoreRun(run);
    setHovered(null);
    gameState.welcome = null;
    gameState.told.clear();
    loadLevel(index);
}

function buttonAt(event) {
    if (!canvasRef) return null;
    const point = pointIn(canvasRef, event);
    const x = point.x * (canvasRef.width / (canvasRef.clientWidth || 1));
    const y = point.y * (canvasRef.height / (canvasRef.clientHeight || 1));
    return Object.keys(gameState.uiButtons).find((name) => {
        const b = gameState.uiButtons[name];
        return b && x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
    }) || null;
}

// Two ways to hold the keyboard, so that one hand moves and the other acts:
// arrows with X and C, or A and D with J and K. Space jumps in both.
const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', KeyZ: 'up', Space: 'up',
    ArrowDown: 'down', KeyS: 'down'
};
const LAYOUTS = { ArrowLeft: 'arrows', ArrowRight: 'arrows', KeyA: 'letters', KeyD: 'letters' };

let held = []; // the keys that are down, the latest last

function readHeld() {
    const moves = held.map((code) => KEYS[code]);
    // With both down, the latest wins, so rolling from one to the other never stops the hero
    const way = moves.filter((move) => move === 'left' || move === 'right').pop();
    Object.assign(keys, {
        left: way === 'left', right: way === 'right', up: moves.includes('up'), down: moves.includes('down'),
        // Space only jumps, but a touch screen has one button for both
        climb: held.some((code) => code === 'ArrowUp' || code === 'KeyW' || (code === 'Space' && gameState.controls === 'touch'))
    });
}

function handleKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || gameState.state === 'LOADING') return;
    sound.init();

    if (e.code === 'KeyM' && !e.repeat) {
        sound.toggleMute();
        return;
    }

    const confirm = e.code === 'Enter' || e.code === 'Space';
    if (gameState.state === 'WIN' || gameState.state === 'GAME_OVER') {
        if (confirm || KEYS[e.code]) e.preventDefault();
        if (e.repeat || gameState.endTimer < END_PAUSE_STEPS) return;
        if (gameState.state === 'WIN') {
            if (confirm) restart({ infinite: true, reward: true });
            else if (e.code === 'KeyR') replayLevels();
        } else if (confirm || e.code === 'KeyR') {
            restart();
        }
        return;
    }

    if (e.code === 'KeyI' && !gameState.welcome) {
        if (!e.repeat) BUTTONS.info();
        return;
    }

    // In the level editor, Escape goes back to editing
    if ((e.code === 'KeyP' || (e.code === 'Escape' && !gameState.isTest)) && !e.repeat && !gameState.welcome) {
        if (gameState.paused) resume();
        else gameState.paused = true;
        return;
    }
    if (gameState.welcome) {
        if (confirm || KEYS[e.code]) e.preventDefault();
        if (confirm && !e.repeat) BUTTONS[gameState.welcome.index === null ? 'playInfinite' : 'continueRun']();
        return;
    }
    if (gameState.paused) {
        // Only here, so that a slip of the finger doesn't end a run
        if (e.code === 'KeyR' && !e.repeat && !gameState.story) restart();
        if (!confirm) {
            if (gameState.story && KEYS[e.code]) e.preventDefault();
            return;
        }
        e.preventDefault();
        if (!e.repeat) resume();
        return;
    }

    const key = KEYS[e.code];
    if (key) {
        // The touch buttons send keys too, but those are not from a keyboard
        if (LAYOUTS[e.code] && e.isTrusted) gameState.controls = LAYOUTS[e.code];
        if (!held.includes(e.code)) {
            held.push(e.code);
            readHeld();
            if (key === 'up' && !e.repeat) player.jumpBuffer = BUFFER_STEPS;
            if (key === 'down' && !e.repeat) startPound();
        }
        e.preventDefault();
    } else if ((e.code === 'KeyX' || e.code === 'KeyJ') && !e.repeat) {
        startDash();
    } else if ((e.code === 'KeyC' || e.code === 'KeyK') && !e.repeat) {
        useAbility();
    }
}

function handleKeyUp(e) {
    if (!KEYS[e.code]) return;
    held = held.filter((code) => code !== e.code);
    readHeld();
}

function releaseKeys() {
    held = [];
    readHeld();
}

function handleBlur() {
    releaseKeys();
    if (gameState.state === 'PLAYING') gameState.paused = true;
}

function replayLevels() {
    gameState.told.clear();
    restart({ infinite: false, level: 0 });
}

/** What a button on the screen does, by its name in hud.js. */
const BUTTONS = {
    pause: () => { gameState.paused = true; },
    info: () => {
        releaseKeys();
        gameState.paused = true;
        gameState.info = true;
        onInfoRef?.();
    },
    resume,
    continueRun,
    again: () => restart(),
    playInfinite: () => restart({ infinite: true, reward: true }),
    replayLevels,
    // Browsers allow it only when the finger is lifted
    fullScreen: () => { fullScreenNext = true; }
};

function handlePointerUp() {
    if (!fullScreenNext) return;
    fullScreenNext = false;
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => {
        resume();
        return window.screen.orientation?.lock?.('landscape'); // where the browser can, and the game isn't turned by konami-game.css
    }).catch(() => {});
}

function handleHidden() {
    if (document.hidden) handleBlur();
}

function handlePointerDown(e) {
    if (e.target !== canvasRef) return;
    sound.init();
    const button = buttonAt(e);
    const over = gameState.state === 'WIN' || gameState.state === 'GAME_OVER';
    if (!button || (over && gameState.endTimer < END_PAUSE_STEPS)) return;
    setHovered(null);
    BUTTONS[button]();
}

function handlePointerMove(e) {
    const button = e.target === canvasRef && e.pointerType !== 'touch' ? buttonAt(e) : null;
    if (button !== gameState.hoveredButton) setHovered(button);
}

function gameLoop(now) {
    if (!canvasRef || !ctxRef) return;
    // Whole steps only, so the speed is the same on every screen; a long stall is dropped
    owed = Math.min(owed + now - lastTime, STEP * 5);
    lastTime = now;
    while (owed >= STEP - 0.5) {
        updatePhysics();
        owed -= STEP;
    }
    draw(ctxRef, canvasRef.width, canvasRef.height, displayTextRef);
    const playing = gameState.state === 'PLAYING' && !gameState.paused;
    if (playing !== wasPlaying) {
        wasPlaying = playing;
        onPlayingRef?.(playing);
    }
    const { kind, uses } = gameState.ability;
    if (`${kind}${uses}` !== shownAbility) {
        shownAbility = `${kind}${uses}`;
        onAbilityRef?.({ kind, uses });
    }
    animFrameId = requestAnimationFrame(gameLoop);
}

/** The info panel was closed: the game goes on, or back to its story. */
export function closeInfo() {
    gameState.info = false;
    gameState.paused = gameState.story;
}

/** One canvas pixel for each pixel of the screen, so that every dot is sharp. */
function fitCanvas() {
    const ratio = window.devicePixelRatio || 1;
    // Its own size: the browser's bars on a phone make the window another height than 100vh
    canvasRef.width = Math.round((canvasRef.clientWidth || window.innerWidth) * ratio);
    canvasRef.height = Math.round((canvasRef.clientHeight || window.innerHeight) * ratio);
    gameState.canFullScreen = gameState.controls === 'touch' && Boolean(document.fullscreenEnabled) && !document.fullscreenElement;

    // How far a notch reaches in, as the game lies (konami-game.css)
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;padding:var(--safe-top) var(--safe-right) 0 var(--safe-left)';
    canvasRef.parentElement.appendChild(probe);
    const style = getComputedStyle(probe);
    const read = (side) => (parseFloat(style[`padding${side}`]) || 0) * ratio;
    gameState.safe = { top: read('Top'), left: read('Left'), right: read('Right') };
    probe.remove();
}

function resizeCanvas() {
    if (!canvasRef) return;
    fitCanvas();
    resizeWorld(canvasRef.width, canvasRef.height);
}

/** The saved levels, or an empty list: then the infinite run is played. */
async function fetchLevels() {
    try {
        const res = await fetch('/api/konami/levels');
        const levels = res.ok ? await res.json() : [];
        return Array.isArray(levels) ? levels : [];
    } catch (err) {
        console.warn(tStatic('logs.konamiCustomLevelsError', undefined), err);
        return [];
    }
}

/**
 * options: { language, t, displayText, testLevel, onInfo, onPlaying, onAbility }. onInfo: the i was pressed. onPlaying(yes): a card
 * opened or closed. onAbility({ kind, uses }): what there is to throw has changed. With testLevel (the level editor), only that level is played and no coins or scores are saved.
 */
export async function startPlatformer(canvas, { language, t = null, displayText = '', testLevel = null, onInfo = null, onPlaying = null, onAbility = null } = {}) {
    stopPlatformer();
    gameState.isTest = Boolean(testLevel);
    loadBest();
    resetRun();
    setPlatformerLocale(language, t);
    displayTextRef = displayText;
    onInfoRef = onInfo;
    onPlayingRef = onPlaying;
    onAbilityRef = onAbility;
    shownAbility = '';
    wasPlaying = null;

    if (window.matchMedia?.('(pointer: coarse)').matches) gameState.controls = 'touch';
    loadFonts();
    canvasRef = canvas;
    ctxRef = canvas.getContext('2d');
    fitCanvas();
    setView(canvas.width, canvas.height);

    const listen = (target, type, handler) => {
        target.addEventListener(type, handler);
        listeners.push(() => target.removeEventListener(type, handler));
    };
    listen(window, 'keydown', handleKeyDown);
    listen(window, 'keyup', handleKeyUp);
    listen(window, 'blur', handleBlur);
    listen(window, 'pagehide', finishRun); // the tab was closed in the middle of a run
    listen(window, 'resize', resizeCanvas);
    listen(window, 'pointerdown', handlePointerDown);
    listen(window, 'pointermove', handlePointerMove);
    listen(window, 'pointerup', handlePointerUp);
    listen(document, 'visibilitychange', handleHidden); // another app, on a phone
    listen(document, 'fullscreenchange', resizeCanvas);

    gameState.state = 'LOADING';
    draw(ctxRef, canvas.width, canvas.height, displayTextRef);
    const levels = testLevel ? [testLevel] : await fetchLevels();
    if (canvasRef !== canvas) return; // left the page while the levels were loading

    gameState.levels = levels;
    gameState.told.clear();
    gameState.welcome = testLevel ? null : readProgress(levels);
    if (gameState.welcome) {
        // Behind the card, the level it is about; its story comes when that is chosen
        const index = gameState.welcome.index ?? levels.length - 1;
        gameState.told.add(levels[index].id);
        loadLevel(index);
        Object.assign(gameState, { paused: true, intro: 0 });
    } else {
        loadLevel(0);
    }
    lastTime = performance.now();
    owed = 0;
    animFrameId = requestAnimationFrame(gameLoop);
}

export function stopPlatformer() {
    if (canvasRef) {
        finishRun();
        canvasRef.style.cursor = 'default';
    }
    if (animFrameId) cancelAnimationFrame(animFrameId);
    animFrameId = null;
    listeners.forEach((remove) => remove());
    listeners = [];
    releaseKeys();
    canvasRef = null;
    ctxRef = null;
    onInfoRef = null;
    onPlayingRef = null;
    onAbilityRef = null;
    fullScreenNext = false;
    if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
}
