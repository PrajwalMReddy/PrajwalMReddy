// Backgrounds, ground colours and the collapse. One look for each name in SCENERIES (tiles.js).
import { gameState, TILE_SIZE } from './model.js';

const LOOKS = {
    meadow: { sky: ['#17415c', '#4f9db8'], far: '#2f7288', near: '#235a5c', rock: '#334155', edge: '#1e293b', top: '#10b981', shine: '#6ee7b7' },
    dusk: { sky: ['#2d1b4e', '#c9684f'], far: '#6d3b62', near: '#472a52', rock: '#4a3550', edge: '#2c1f35', top: '#e08a4b', shine: '#fcd29f' },
    night: { sky: ['#080c20', '#27336b'], far: '#1b2450', near: '#121a3b', rock: '#2c3560', edge: '#171d3d', top: '#5b7cfa', shine: '#b4c6ff', stars: true },
    cavern: { sky: ['#0c0b16', '#30204a'], far: '#211736', near: '#171026', rock: '#3b3350', edge: '#1d1830', top: '#a26bdc', shine: '#dcc2ff' },
    snow: { sky: ['#27506e', '#83afc4'], far: '#648fa8', near: '#426b85', rock: '#3f5468', edge: '#263747', top: '#dbe8f2', shine: '#ffffff', stars: true },
    ember: { sky: ['#170a0c', '#5c2a18'], far: '#3d1a16', near: '#27100f', rock: '#46302c', edge: '#271817', top: '#f97316', shine: '#fdba74' }
};

export const currentLook = () => LOOKS[gameState.scenery] || LOOKS.meadow;

let shown = null;
let previous = null;
let fade = 1;

function hills(ctx, width, height, color, base, size, shift) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 16; x += 16) {
        const at = (x + shift) / size;
        ctx.lineTo(x, height * base - height * 0.1 * (Math.sin(at) + 0.6 * Math.sin(at * 2.3 + 1) + 0.25 * Math.sin(at * 5.1)));
    }
    ctx.lineTo(width, height);
    ctx.fill();
}

function paint(ctx, width, height, look) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, look.sky[0]);
    sky.addColorStop(1, look.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (look.stars) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let i = 0; i < 70; i++) {
            const x = (((i * 173.3 - gameState.cameraX * 0.04) % width) + width) % width;
            ctx.fillRect(x, (i * 97.7) % (height * 0.7), i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
        }
    }
    hills(ctx, width, height, look.far, 0.62, 260, gameState.cameraX * 0.15);
    hills(ctx, width, height, look.near, 0.8, 170, gameState.cameraX * 0.35 + 900);
}

/** The sky and hills; one scenery fades into the next. */
export function drawBackground(ctx, width, height) {
    const look = currentLook();
    if (look !== shown) {
        previous = shown;
        shown = look;
        fade = previous ? 0 : 1;
    }
    if (fade < 1 && previous) paint(ctx, width, height, previous);
    ctx.globalAlpha = fade;
    paint(ctx, width, height, look);
    ctx.globalAlpha = 1;
    fade = Math.min(1, fade + 0.02);
}

/** Shows the level's scenery at once, with no fade: for the level editor. */
export function settleBackground() {
    shown = currentLook();
    fade = 1;
}

/** In world coordinates: everything left of the wall is falling to pieces. */
export function drawWall(ctx, height) {
    const { wall } = gameState;
    if (!wall) return;
    const edge = wall.x * TILE_SIZE;
    const from = gameState.cameraX - TILE_SIZE;
    if (edge < from) return;
    const block = TILE_SIZE / 2;
    ctx.fillStyle = '#0b0710';
    ctx.fillRect(from, -height, edge - block * 2 - from, height * 3);
    for (let i = -2; i * block < height + block; i++) {
        const ragged = Math.sin(i * 12.9 + gameState.levelFrames * 0.07) * block * 0.9;
        const x = edge - block * 2 + ragged;
        ctx.fillStyle = '#0b0710';
        ctx.fillRect(from, i * block, x - from + block, block + 1);
        ctx.fillStyle = i % 3 === 0 ? '#f97316' : '#e11d48';
        ctx.fillRect(x + block, i * block, 4, block);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
        ctx.fillRect(x + block * 1.5 + ragged, i * block + block * 0.2, block * 0.35, block * 0.35);
    }
}
