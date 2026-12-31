// The sky and hills behind a level, in dots, and the collapse. One look for each name in SCENERIES (tiles.js).
import { fireball } from './effectsArt.js';
import { gameState, TILE_SIZE } from './model.js';
import { ART, hash, sprite } from './pixels.js';

const LOOKS = {
    meadow: { sky: ['#17415c', '#4f9db8'], far: '#2f7288', near: '#235a5c' },
    dusk: { sky: ['#2d1b4e', '#c9684f'], far: '#6d3b62', near: '#472a52' },
    night: { sky: ['#080c20', '#27336b'], far: '#1b2450', near: '#121a3b', stars: true },
    cavern: { sky: ['#0c0b16', '#30204a'], far: '#211736', near: '#171026' },
    snow: { sky: ['#27506e', '#83afc4'], far: '#648fa8', near: '#426b85', stars: true },
    ember: { sky: ['#170a0c', '#5c2a18'], far: '#3d1a16', near: '#27100f' }
};

let shown = null;
let previous = null;
let fade = 1;

const mix = (a, b, t) => {
    const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t)).join(', ')})`;
};

/** Flat bands of colour that run into each other in a pattern of dots. */
const sky = (name, height) => sprite(`sky|${name}|${height}`, 64, height, (g) => {
    const look = LOOKS[name];
    const bands = 9;
    const deep = height / bands;
    for (let i = 0; i < bands; i++) {
        g.fillStyle = mix(look.sky[0], look.sky[1], i / (bands - 1));
        const y = Math.round(i * deep);
        g.fillRect(0, y, 64, Math.ceil(deep) + 1);
        if (i) for (let x = 0; x < 64; x += 2) g.fillRect(x + (i % 2), y - 1 - (x % 4 ? 0 : 1), 1, 1);
    }
});

function hills(g, width, height, color, light, base, size, shift) {
    for (let x = 0; x < width; x += 2) {
        const at = (Math.floor(x / 2) * 2 + shift) / size;
        const y = Math.round((height * base - height * 0.1 * (Math.sin(at) + 0.6 * Math.sin(at * 2.3 + 1) + 0.25 * Math.sin(at * 5.1))) / 2) * 2;
        g.fillStyle = color;
        g.fillRect(x, y, 2, height - y);
        g.fillStyle = light;
        g.fillRect(x, y, 2, 2);
    }
}

function paint(g, width, height, name, camX) {
    const look = LOOKS[name];
    const picture = sky(name, height);
    for (let x = 0; x < width; x += 64) g.drawImage(picture, x, 0);
    if (look.stars) {
        g.fillStyle = 'rgba(255, 255, 255, 0.6)';
        for (let i = 0; i < 70; i++) {
            const x = (((Math.floor(i * 57.7) - Math.floor(camX * 0.04)) % width) + width) % width;
            g.fillRect(x, Math.floor((i * 31.7) % (height * 0.7)), 1, i % 5 === 0 ? 2 : 1);
        }
    }
    const far = Math.floor(camX * 0.15 / 2) * 2;
    const near = Math.floor(camX * 0.35 / 2) * 2;
    hills(g, width, height, look.far, mix(look.far, '#ffffff', 0.08), 0.62, 92, far);
    hills(g, width, height, look.near, mix(look.near, '#ffffff', 0.08), 0.8, 60, near + 320);
}

/** The sky and hills; one scenery fades into the next. */
export function drawBackground(g, width, height, camX) {
    const name = LOOKS[gameState.scenery] ? gameState.scenery : 'meadow';
    if (name !== shown) {
        previous = shown;
        shown = name;
        fade = previous ? 0 : 1;
    }
    if (fade < 1 && previous) paint(g, width, height, previous, camX);
    g.globalAlpha = fade;
    paint(g, width, height, name, camX);
    g.globalAlpha = 1;
    fade = Math.min(1, fade + 0.02);
}

/** Shows the level's scenery at once, with no fade: for the level editor. */
export function settleBackground() {
    shown = LOOKS[gameState.scenery] ? gameState.scenery : 'meadow';
    fade = 1;
}

/** Everything left of the collapse is smoke, with a front of rolling fire. */
export function drawWall(g, camX, camY, height) {
    const { wall } = gameState;
    if (!wall) return;
    const edge = Math.round((wall.x * TILE_SIZE) / (TILE_SIZE / ART));
    if (edge < camX - 40) return;
    const time = gameState.levelFrames;
    g.fillStyle = '#120c10';
    g.fillRect(camX, camY, Math.max(0, edge - 30 - camX), height);
    for (let layer = 0; layer < 3; layer++) {
        const step = 9;
        const first = Math.floor(camY / step) - 1;
        for (let i = first; i * step < camY + height + step; i++) {
            const roll = Math.floor(time / 5 + hash(i, layer, 2) * 40);
            const size = 7 + Math.floor(hash(i, layer, roll >> 1) * 4);
            const x = edge - [30, 20, 9][layer] + Math.round(Math.sin(time * 0.06 + i * 1.7 + layer) * 4);
            const stage = layer === 0 ? 4 : layer === 1 ? 3 : 1 + (roll % 2);
            const y = i * step + (layer % 2) * 4 - (Math.floor(time / 3) % step);
            g.drawImage(fireball(size, stage), x - size - 2, y - size - 2);
        }
    }
}
