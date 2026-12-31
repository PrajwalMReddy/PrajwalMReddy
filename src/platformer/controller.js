// Starts and stops the game, and reads the keyboard and pointer. The rules are in physics.js.
import { sound } from './audio';
import { tStatic } from '../locales';
import {
    finishRun, gameState, initInfiniteMode, loadBest, loadLevel, player, resetRun, resizeWorld, setPlatformerLocale, setView, syncCoinsWithCode
} from './model';
import { JUMP_BUFFER_STEPS, keys, startDash, startPound, updatePhysics, useAbility } from './physics';
import { draw } from './view';

export { setPlatformerLocale };

const STEP = 1000 / 60;
// So that a jump pressed at the last moment doesn't skip the result
const END_PAUSE_STEPS = 40;

let animFrameId = null;
let canvasRef = null;
let ctxRef = null;
let displayTextRef = '';
let listeners = [];
let lastTime = 0;
let owed = 0;

function setHovered(name) {
    gameState.hoveredButton = name;
    if (canvasRef) canvasRef.style.cursor = name ? 'pointer' : 'default';
}

/** A new run: the score starts again. */
function restart({ infinite = gameState.isInfinite, level = gameState.currentLevelIdx, reward = false } = {}) {
    finishRun();
    resetRun();
    setHovered(null);
    if (infinite) initInfiniteMode(reward);
    else loadLevel(level);
}

function buttonAt(event) {
    if (!canvasRef) return null;
    const rect = canvasRef.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvasRef.width / (rect.width || 1));
    const y = (event.clientY - rect.top) * (canvasRef.height / (rect.height || 1));
    return Object.keys(gameState.uiButtons).find((name) => {
        const b = gameState.uiButtons[name];
        return b && x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
    }) || null;
}

const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', Space: 'up',
    ArrowDown: 'down', KeyS: 'down'
};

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
            else if (e.code === 'KeyR') restart({ level: 0 });
        } else if (confirm || e.code === 'KeyR') {
            restart();
        }
        return;
    }

    if (e.code === 'KeyP' && !e.repeat) {
        gameState.paused = !gameState.paused;
        return;
    }
    if (gameState.paused) {
        if (!confirm) return;
        gameState.paused = false;
        e.preventDefault();
        return;
    }

    const key = KEYS[e.code];
    if (key) {
        if (!keys[key] && key === 'up') player.jumpBuffer = JUMP_BUFFER_STEPS;
        if (!keys[key] && key === 'down') startPound();
        keys[key] = true;
        e.preventDefault();
    } else if ((e.code === 'KeyX' || e.code === 'KeyJ') && !e.repeat) {
        startDash();
    } else if ((e.code === 'KeyC' || e.code === 'KeyK') && !e.repeat) {
        useAbility();
    } else if (e.code === 'KeyR' && !e.repeat) {
        restart();
    }
}

function handleKeyUp(e) {
    if (KEYS[e.code]) keys[KEYS[e.code]] = false;
}

function releaseKeys() {
    Object.keys(keys).forEach((key) => { keys[key] = false; });
}

function handleBlur() {
    releaseKeys();
    if (gameState.state === 'PLAYING') gameState.paused = true;
}

function handlePointerDown(e) {
    if (e.target !== canvasRef) return;
    sound.init();
    if (gameState.paused) {
        gameState.paused = false;
    } else if (gameState.state === 'WIN') {
        const button = buttonAt(e);
        if (button === 'playInfinite') restart({ infinite: true, reward: true });
        else if (button === 'replayLevels') restart({ infinite: false, level: 0 });
    } else if (gameState.state === 'GAME_OVER' && gameState.endTimer >= END_PAUSE_STEPS) {
        restart();
    }
}

function handlePointerMove(e) {
    const button = gameState.state === 'WIN' ? buttonAt(e) : null;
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
    animFrameId = requestAnimationFrame(gameLoop);
}

/** One canvas pixel for each pixel of the screen, so that every dot is sharp. */
function fitCanvas() {
    const ratio = window.devicePixelRatio || 1;
    canvasRef.width = Math.round(window.innerWidth * ratio);
    canvasRef.height = Math.round(window.innerHeight * ratio);

    // How far a notch reaches in
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)';
    document.body.appendChild(probe);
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
 * options: { language, t, displayText, testLevel }. With testLevel (the level editor), only that
 * level is played and no coins or scores are saved.
 */
export async function startPlatformer(canvas, { language, t = null, displayText = '', testLevel = null } = {}) {
    stopPlatformer();
    gameState.isTest = Boolean(testLevel);
    if (!testLevel) syncCoinsWithCode();
    loadBest();
    resetRun();
    setPlatformerLocale(language, t);
    displayTextRef = displayText;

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

    gameState.state = 'LOADING';
    draw(ctxRef, canvas.width, canvas.height, displayTextRef);
    const levels = testLevel ? [testLevel] : await fetchLevels();
    if (canvasRef !== canvas) return; // left the page while the levels were loading

    gameState.levels = levels;
    loadLevel(0);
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
}
