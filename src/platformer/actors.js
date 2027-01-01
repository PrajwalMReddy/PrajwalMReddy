// How the newer inhabitants and pieces look: the tame elephant, the guardian, captives, stone mouths, arrows and ropes.
// Coordinates are dots, 16 to a block, as in sprites.js.
import { isDazed } from './guardian.js';
import { gameState, player, TILE_SIZE } from './model.js';
import { ART, ball, glow, outline, shape, sprite } from './pixels.js';
import { ropeAt } from './ropes.js';
import { ARROW_EVERY } from './blasts.js';

const INK = '#0d0c12';
const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const tick = (every, frames) => Math.floor(gameState.levelFrames / every) % frames;

// ----- The tame elephant -----

const HIDE = ['#b9b2b6', '#8d868e', '#665f6b', '#3c3743'];

/** Facing right, feet at (22, 32) of a 48 by 34 picture. */
const elephant = (frame) => sprite(`tame|${frame}`, 48, 34, (g, canvas) => {
    const [lit, face, dim, deep] = HIDE;
    // Far legs, then near ones
    const swing = [0, 1, 0, -1][frame];
    for (const [x, way, color] of [[9, -1, dim], [25, 1, dim], [5, 1, face], [21, -1, face]]) {
        px(g, color, x + swing * way, 20, 6, 12);
        px(g, lit, x + swing * way, 31, 6, 1);
        px(g, '#d9a441', x + swing * way, 28, 6, 1); // anklets
    }
    // The body, high at the shoulder
    ball(g, face, 12, 16, 9);
    ball(g, face, 23, 15, 9.5);
    px(g, face, 11, 7, 13, 16);
    px(g, lit, 9, 7, 16, 1);
    px(g, dim, 6, 23, 23, 2);
    px(g, dim, 2, 12, 1, 9);
    px(g, deep, 2, 21, 2, 2);
    // The cloth on its back, with a border and bells
    shape(g, '#a8342a', [[9, 6], [26, 6], [27, 20], [8, 20]]);
    px(g, '#d9584a', 9, 6, 17, 1);
    for (let i = 0; i < 9; i++) px(g, i % 2 ? '#f4d27a' : '#d9a441', 8 + i * 2, 18, 2, 2);
    for (let i = 0; i < 5; i++) px(g, '#f4d27a', 9 + i * 4, 21, 1, 2);
    for (const [x, y] of [[12, 10], [18, 10], [24, 10], [15, 14], [21, 14]]) {
        px(g, '#f4d27a', x, y, 1, 3);
        px(g, '#f4d27a', x - 1, y + 1, 3, 1);
    }
    px(g, '#d9a441', 11, 4, 12, 2);
    px(g, '#f4d27a', 11, 4, 12, 1);
    // The head, the ear and the trunk
    ball(g, face, 33, 12, 7.5);
    ball(g, lit, 33, 10, 5);
    ball(g, face, 34, 12, 6.5);
    shape(g, dim, [[26, 7], [32, 8], [32, 17], [28, 21], [25, 16]]);
    px(g, lit, 26, 7, 5, 1);
    px(g, deep, 31, 9, 1, 8);
    const curl = frame % 2;
    px(g, face, 38, 13, 4, 8);
    px(g, face, 39, 20, 3, 7);
    px(g, face, 40 + curl, 26, 4, 3);
    px(g, lit, 41, 14, 1, 11);
    for (const y of [16, 19, 22]) px(g, dim, 39, y, 2, 1);
    px(g, '#fff8e4', 37, 19, 7, 2);
    px(g, '#d9a441', 40, 19, 1, 2);
    px(g, INK, 36, 11, 2, 2);
    px(g, '#ffffff', 37, 11);
    // A net of gold on its brow
    px(g, '#d9a441', 32, 5, 5, 1);
    px(g, '#c43a24', 35, 6, 2, 2);
    px(g, '#d9a441', 38, 7, 1, 4);
    outline(g, canvas, INK);
});

export function drawElephants(g, onScreen, at) {
    for (const e of gameState.elephants) {
        if (!onScreen(e)) continue;
        const ridden = player.mount === e;
        const frame = ridden && (Math.abs(player.vx) > 0.01 * TILE_SIZE) ? Math.floor((e.step || 0) * 2.2) % 4 : 0;
        g.save();
        g.translate(at(e.x + e.width / 2), at(e.y + e.height));
        if ((e.dir || 1) < 0) g.scale(-1, 1);
        g.drawImage(elephant(frame), -22, -32);
        g.restore();
    }
}

// ----- The guardian -----

const STONE = { calm: ['#d8c9a4', '#a8966e', '#76674a', '#3f3628'], hurt: ['#ffffff', '#f4e4c0', '#d8c9a4', '#76674a'] };

/** Facing right, feet at (30, 50) of a 64 by 54 picture. face: 'asleep' | 'calm' | 'angry' | 'dazed'. */
const guardian = (face, frame, cracks, tone) => sprite(`guardian|${face}|${frame}|${cracks}|${tone}`, 64, 54, (g, canvas) => {
    const [lit, mid, dim, deep] = STONE[tone];
    const swing = [0, 2, 0, -2][frame];
    // The tail, a flame on a stem
    for (let i = 0; i < 14; i++) px(g, mid, 6 - Math.sin(i / 5) * 3, 34 - i * 1.6, 3, 3);
    ball(g, mid, 6, 11, 4);
    ball(g, lit, 5, 9, 2);
    shape(g, mid, [[3, 10], [6, 2], [10, 10]]);
    // Legs with claws
    for (const [x, way, color] of [[14, -1, dim], [36, 1, dim], [8, 1, mid], [29, -1, mid]]) {
        px(g, color, x + swing * way, 32, 8, 16);
        px(g, color, x + swing * way, 45, 11, 5);
        px(g, lit, x + swing * way, 45, 10, 1);
        for (const k of [3, 6, 9]) px(g, deep, x + swing * way + k, 48, 1, 2);
        px(g, deep, x + swing * way, 40, 8, 1);
        px(g, lit, x + swing * way, 41, 8, 1);
    }
    // The body, with a band of lotus petals
    ball(g, mid, 16, 28, 10);
    px(g, mid, 14, 18, 24, 20);
    px(g, lit, 12, 18, 24, 1);
    px(g, dim, 9, 36, 30, 3);
    for (let x = 12; x < 30; x += 5) {
        shape(g, lit, [[x, 24], [x + 4, 24], [x + 2, 30]]);
        px(g, deep, x + 2, 25, 1, 2);
    }
    px(g, deep, 11, 22, 20, 1);
    px(g, deep, 11, 31, 20, 1);
    // The mane: curls in two rings
    ball(g, dim, 42, 21, 17);
    for (const [r, n, size] of [[15, 15, 3.4], [10.5, 11, 3]]) for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const [x, y] = [42 + Math.cos(a) * r, 21 + Math.sin(a) * r];
        ball(g, mid, x, y, size);
        px(g, lit, x - 1, y - 2, 2, 1);
        px(g, deep, x, y, 1, 1);
    }
    // The face
    ball(g, mid, 45, 21, 9.5);
    ball(g, lit, 45, 17, 6);
    ball(g, mid, 45, 19, 6.5);
    for (const x of [33, 49]) {
        shape(g, mid, [[x, 8], [x + 3, 1], [x + 6, 8]]);
        px(g, deep, x + 3, 4, 1, 3);
    }
    const eye = { asleep: deep, calm: '#ffe26a', angry: '#ff5a2c', dazed: '#9fd8e8' }[face];
    for (const x of [40, 49]) {
        if (face === 'asleep') {
            px(g, deep, x, 18, 5, 1);
            continue;
        }
        ball(g, deep, x + 2, 18, 3.4);
        ball(g, eye, x + 2, 18, 2.4);
        if (face === 'dazed') {
            px(g, deep, x + 1, 17);
            px(g, deep, x + 3, 17);
            px(g, deep, x + 2, 18);
            px(g, deep, x + 1, 19);
            px(g, deep, x + 3, 19);
        } else px(g, INK, x + 2, 17, 2, 2);
    }
    px(g, deep, 38, 14, 6, 1);
    px(g, deep, 49, 14, 6, 1);
    px(g, lit, 45, 20, 4, 3);
    px(g, deep, 45, 23, 4, 1);
    // The mouth: open and full of teeth, unless it sleeps
    if (face === 'asleep') px(g, deep, 40, 27, 14, 1);
    else {
        px(g, deep, 39, 25, 16, 6);
        px(g, '#a8342a', 41, 28, 12, 3);
        for (let x = 39; x < 55; x += 3) px(g, '#fff8e4', x, 25, 2, x % 2 ? 2 : 3);
        px(g, '#fff8e4', 40, 29, 1, 2);
        px(g, '#fff8e4', 53, 29, 1, 2);
    }
    px(g, mid, 42, 31, 10, 3);
    outline(g, canvas, INK);
    // Cracks, one for each hit
    const lines = [[[20, 18], [22, 22], [19, 26], [23, 31], [21, 36]], [[36, 8], [39, 12], [36, 16], [40, 21]], [[30, 20], [27, 26], [31, 30]]];
    for (const points of lines.slice(0, cracks)) for (let i = 1; i < points.length; i++) {
        const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
        for (let k = 0; k <= 6; k++) px(g, INK, x0 + ((x1 - x0) * k) / 6, y0 + ((y1 - y0) * k) / 6, k % 3 ? 1 : 2, 1);
    }
});

export function drawGuardian(g, at) {
    for (const wave of gameState.waves) {
        const x = at(wave.x);
        const y = at(wave.feet);
        const high = 5 + tick(3, 3);
        for (const [dx, h, color] of [[-5, high - 4, '#8f7f60'], [-2, high, '#cbbfae'], [1, high + 1, '#f4ead0'], [4, high - 3, '#8f7f60']]) px(g, color, x + dx * wave.dir, y - h, 3, h);
    }
    const beast = gameState.guardian;
    if (!beast || beast.hits <= 0) return;
    const { mode } = beast;
    const face = mode === 'asleep' ? 'asleep' : isDazed() ? 'dazed' : ['warn', 'charge', 'crouch', 'leap', 'roar'].includes(mode) ? 'angry' : 'calm';
    const frame = ['walk', 'charge'].includes(mode) ? Math.floor((beast.step || 0) * 1.6) % 4 : 0;
    const shiver = ['warn', 'roar', 'hurt'].includes(mode) ? tick(2, 2) * 2 - 1 : 0;
    const sink = mode === 'crouch' ? 3 : 0;
    const x = at(beast.x + beast.width / 2) + shiver;
    const feet = at(beast.y + beast.height);
    g.save();
    g.translate(x, feet);
    if (beast.dir < 0) g.scale(-1, 1);
    const picture = guardian(face, frame, 3 - beast.hits, mode === 'hurt' && tick(4, 2) ? 'hurt' : 'calm');
    g.drawImage(picture, -30, -50 + sink, 64, 54 - sink);
    g.restore();
    // Stars go round a dazed head
    if (isDazed()) for (let i = 0; i < 4; i++) {
        const a = gameState.levelFrames / 14 + (i * Math.PI) / 2;
        const [sx, sy] = [Math.round(x + beast.dir * 12 + Math.cos(a) * 16), Math.round(feet - 54 + Math.sin(a) * 4)];
        px(g, INK, sx - 2, sy - 1, 5, 3);
        px(g, INK, sx - 1, sy - 2, 3, 5);
        px(g, '#ffd23c', sx - 1, sy, 3, 1);
        px(g, '#ffd23c', sx, sy - 1, 1, 3);
    }
}

// ----- Captives -----

const CLOTHES = [['#e8dcc0', '#b9a680', '#4f7a5a'], ['#d9a441', '#a8742a', '#a8402c'], ['#a8c4c0', '#6f918e', '#d9a441']];

/** Someone from the village, feet at (9, 21) of an 18 by 23 picture. look: which clothes, up: arms in the air. */
const villager = (look, up) => sprite(`villager|${look}|${up}`, 18, 23, (g, canvas) => {
    const [cloth, shade, sash] = CLOTHES[look];
    const [skin, dim] = [['#b87a4a', '#8a5430'], ['#96603a', '#6c4024'], ['#c98a5a', '#96592f']][look];
    px(g, cloth, 6, 14, 7, 6);
    px(g, shade, 9, 15, 1, 5);
    px(g, sash, 6, 18, 7, 1);
    px(g, dim, 6, 20, 2, 1);
    px(g, dim, 11, 20, 2, 1);
    px(g, skin, 6, 9, 7, 5);
    px(g, sash, 6, 9, 3, 2);
    px(g, sash, 8, 11, 3, 2);
    if (up) {
        px(g, skin, 4, 5, 2, 6);
        px(g, skin, 13, 5, 2, 6);
    } else {
        px(g, skin, 4, 10, 2, 5);
        px(g, skin, 13, 10, 2, 5);
    }
    px(g, skin, 6, 3, 7, 6);
    px(g, '#2a1a16', 5, 2, 9, 3);
    if (look === 1) px(g, '#e8dcc0', 5, 1, 9, 3); // a turban
    else px(g, '#2a1a16', look ? 4 : 8, look ? 3 : 0, 3, 3);
    px(g, INK, 8, 6, 1, 1);
    px(g, INK, 11, 6, 1, 1);
    px(g, '#e8c14a', 5, 7, 1, 1);
    outline(g, canvas, INK);
});

const cage = () => sprite('cage', 20, 27, (g, canvas) => {
    for (const x of [2, 6, 13, 17]) {
        px(g, '#a8a04a', x, 4, 1, 20);
        px(g, '#6a6428', x, 9, 1, 1);
        px(g, '#6a6428', x, 17, 1, 1);
    }
    for (const y of [3, 13, 23]) {
        px(g, '#dcd680', 1, y, 18, 1);
        px(g, '#a8a04a', 1, y + 1, 18, 1);
        for (const x of [2, 6, 13, 17]) px(g, '#c98a50', x, y, 1, 2);
    }
    px(g, '#a8a04a', 8, 1, 4, 2);
    outline(g, canvas, INK);
});

export function drawCaptives(g, onScreen, at) {
    for (const p of gameState.captives) {
        if (!onScreen(p)) continue;
        const x = at(p.x + p.width / 2);
        const feet = at(p.y + p.height);
        const look = (p.c * 7 + p.r) % 3;
        if (!p.free) {
            g.drawImage(villager(look, tick(50, 4) === 0), x - 9, feet - 21);
            g.drawImage(cage(), x - 10, feet - 25);
            continue;
        }
        // Jumps for joy, then waves
        const leap = p.age < 150 ? Math.round(Math.abs(Math.sin(p.age / 8)) * 7) : 0;
        g.drawImage(villager(look, p.age < 150 || tick(20, 3) === 0), x - 9, feet - 21 - leap);
    }
}

// ----- Stone mouths, arrows and ropes -----

/** A lion's head on the wall, looking right. */
const mouthHead = (ready) => sprite(`mouth|${ready}`, 18, 18, (g, canvas) => {
    const [lit, mid, dim, deep] = ['#c8c0ae', '#948c7c', '#655e52', '#2e2a26'];
    px(g, dim, 1, 1, 5, 16);
    px(g, lit, 1, 1, 5, 1);
    for (const y of [4, 8, 12]) px(g, deep, 2, y, 3, 1);
    ball(g, dim, 8, 9, 7);
    for (const [x, y] of [[4, 4], [8, 2], [3, 9], [4, 13], [8, 15]]) {
        ball(g, mid, x, y, 2);
        px(g, lit, x - 1, y - 1);
    }
    px(g, mid, 8, 4, 7, 4);
    px(g, lit, 8, 4, 6, 1);
    px(g, mid, 8, 11, 7, 3);
    px(g, deep, 9, 8, 8, 3);
    px(g, ready ? '#ff8a1c' : '#1a1614', 11, 8, 5, 3);
    px(g, '#fff8e4', 13, 7, 1, 2);
    px(g, '#fff8e4', 13, 10, 1, 2);
    px(g, ready ? '#ff5a2c' : '#ffe26a', 11, 5, 2, 2);
    outline(g, canvas, INK);
});

export function drawMouths(g, onScreen, at) {
    for (const m of gameState.mouths) {
        if (!onScreen(m)) continue;
        // Its eyes light up before it shoots
        const ready = m.timer < 32 && m.timer < ARROW_EVERY;
        const [x, y] = [at(m.x + m.width / 2), at(m.y + m.height / 2)];
        if (ready) glow(g, '255, 130, 50', x + m.dir * 5, y, 16, 0.6);
        g.save();
        g.translate(x, y);
        if (m.dir < 0) g.scale(-1, 1);
        g.drawImage(mouthHead(ready), -9, -9);
        g.restore();
    }
}

/** Pointing right, its middle at (9, 3). */
export const arrowSprite = () => sprite('arrow', 18, 7, (g, canvas) => {
    px(g, '#b98148', 2, 3, 11, 1);
    px(g, '#e6edf2', 12, 2, 3, 3);
    px(g, '#e6edf2', 15, 3, 1, 1);
    px(g, '#c43a24', 1, 2, 3, 1);
    px(g, '#c43a24', 1, 4, 3, 1);
    px(g, '#f4ecd6', 2, 2, 1, 1);
    outline(g, canvas, INK);
});

export function drawRopes(g, left, right) {
    for (const rope of gameState.ropes) {
        const { a, b } = rope;
        const from = (a.c + 0.5) * ART;
        const to = (b.c + 0.5) * ART;
        if (to < left || from > right) continue;
        const held = player.rope === rope ? ((player.x + player.width / 2) / TILE_SIZE) * ART : null;
        for (let x = Math.max(from, Math.floor(left)); x <= Math.min(to, right); x++) {
            // It gives under a weight
            const pull = held === null ? 0 : Math.max(0, 1 - Math.abs(x - held) / 30) * 2;
            const y = Math.round(ropeAt(rope, x / ART).y * ART + pull);
            px(g, INK, x, y - 1, 1, 4);
            px(g, Math.floor(x / 2) % 2 ? '#dcb878' : '#a8824a', x, y, 1, 2);
        }
        for (const end of [a, b]) {
            // A post with a knot
            const [x, y] = [(end.c + 0.5) * ART, (end.r + 0.5) * ART];
            px(g, INK, x - 3, y - 6, 6, 15);
            px(g, '#8a5a30', x - 2, y - 5, 4, 13);
            px(g, '#b98148', x - 2, y - 5, 1, 13);
            px(g, INK, x - 4, y - 2, 8, 5);
            px(g, '#dcb878', x - 3, y - 1, 6, 1);
            px(g, '#a8824a', x - 3, y, 6, 1);
            px(g, '#dcb878', x - 3, y + 1, 6, 1);
        }
    }
}
