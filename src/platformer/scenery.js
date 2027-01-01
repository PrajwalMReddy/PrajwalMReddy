// What is far behind a level, in dots: the sky of the hour, which moves on as the level is crossed, and
// the outline of the place. And the collapse. Hours and places are named in tiles.js.
import { HOURS, hourAfter, isDark, mix } from './light.js';
import { gameState, player, TILE_SIZE } from './model.js';
import { ART, ball, canvasOf, glow, hash, shape, sprite } from './pixels.js';

const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

// ----- Sky -----

const STEPS = 12; // that an hour's sky takes to become the next
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The three colours of the sky, part of the way to the next hour. */
function skyAt(hour, step) {
    const to = HOURS[hourAfter(hour)].sky;
    return HOURS[hour].sky.map((color, i) => mix(color, to[i], (step / STEPS) * 0.8));
}

/** Bands of colour that run into each other in a pattern of dots. */
const sky = (hour, step, height) => sprite(`sky|${hour}|${step}|${height}`, 64, height, (g, canvas) => {
    const [top, middle, low] = skyAt(hour, step);
    const bands = 14;
    const colors = Array.from({ length: bands + 1 }, (_, i) => {
        const t = i / bands;
        return t < 0.55 ? mix(top, middle, t / 0.55) : mix(middle, low, (t - 0.55) / 0.45);
    });
    for (let y = 0; y < height; y++) {
        const at = Math.min(0.999, y / (height * 0.82)) * bands;
        const band = Math.floor(at);
        px(g, colors[band], 0, y, 4, 1);
        for (let x = 0; x < 4; x++) if (at - band > (DITHER[(y % 4) * 4 + x] + 0.5) / 16) px(g, colors[band + 1], x, y);
    }
    for (let x = 4; x < 64; x *= 2) g.drawImage(canvas, 0, 0, x, height, x, 0, x, height);
});

function drawDisc(g, width, height, hour, step) {
    const look = HOURS[hour];
    const next = HOURS[hourAfter(hour)];
    const [x0, y0] = look.sun || look.moon;
    // It only goes towards where the same disc is next
    const [x1, y1] = (look.sun ? next.sun : next.moon) || [x0 + 0.06, y0 + (look.sun ? 0.16 : 0.1)];
    const t = (step / STEPS) * 0.8;
    const x = Math.round((x0 + (x1 - x0) * t) * width);
    const y = Math.round((y0 + (y1 - y0) * t) * height);
    if (look.sun) {
        const low = y0 > 0.5;
        glow(g, '255, 232, 170', x, y, low ? 64 : 48, 0.6);
        ball(g, low ? '#ffd08a' : '#fff0c0', x, y, low ? 16 : 11);
        ball(g, low ? '#ffe6b0' : '#fffbe6', x, y, low ? 13 : 9);
        return;
    }
    glow(g, '200, 214, 255', x, y, 46, 0.5);
    ball(g, '#e8ecff', x, y, 12);
    for (const [dx, dy, r] of [[-4, -3, 3], [4, 2, 2.4], [-1, 6, 2], [5, -5, 1.6]]) ball(g, '#c3cbee', x + dx, y + dy, r);
}

const cloud = (kind, color, light) => sprite(`cloud|${kind}|${color}`, 90, 16, (g) => {
    for (let i = 0; i < 7; i++) {
        const x = 12 + i * 11;
        const r = 2 + hash(i, kind, 3) * 4 + (i > 1 && i < 5 ? 2 : 0);
        ball(g, light, x, 11 - r * 0.5, r);
        ball(g, color, x, 12 - r * 0.4, r);
    }
    g.clearRect(0, 13, 90, 3);
    px(g, color, 8, 12, 74, 1);
});

// ----- The outline of a place -----
// Painted from the ground up: y is the foot of what is built. tone: shade, body, light; lamp: a lit window, or none.

const finial = (g, x, y, [, body, light]) => {
    px(g, body, x - 1, y - 3, 3, 3);
    px(g, light, x, y - 6, 1, 4);
};

/** A Kadamba tower: a plain hall, and a pyramid of flat steps with a small pot on top. */
function kadambaTower(g, x, y, size, tone, lamp) {
    const [shade, body, light] = tone;
    const half = Math.round(size * 0.5);
    const wall = Math.round(size * 0.55);
    px(g, body, x - half, y - wall, half * 2, wall);
    px(g, light, x - half, y - wall, 2, wall);
    px(g, shade, x + half - 4, y - wall, 4, wall);
    for (let i = -1; i <= 1; i += 2) px(g, shade, x + i * Math.round(half * 0.55) - 1, y - wall + 3, 2, wall - 3);
    px(g, lamp || shade, x - 3, y - Math.round(wall * 0.6), 6, Math.round(wall * 0.6));
    const steps = Math.max(5, Math.round(size / 7));
    for (let i = 0; i < steps; i++) {
        const w = Math.round((half + 2) * (1 - i / (steps + 0.8)));
        const top = y - wall - (i + 1) * 4;
        px(g, shade, x - w + 1, top + 3, w * 2 - 2, 1);
        px(g, body, x - w, top, w * 2, 3);
        px(g, light, x - w, top, w * 2 - 3, 1);
        px(g, shade, x + Math.round(w * 0.55), top + 1, Math.max(1, Math.round(w * 0.45)), 2);
    }
    finial(g, x, y - wall - steps * 4, tone);
}

/** A southern tower of storeys, each with a row of little shrines, and a dome. */
function vimana(g, x, y, size, tone, lamp) {
    const [shade, body, light] = tone;
    const half = Math.round(size * 0.48);
    px(g, body, x - half - 3, y - 5, half * 2 + 6, 5);
    px(g, light, x - half - 3, y - 5, half * 2 + 6, 1);
    let top = y - 5;
    for (let i = 0; i < 4; i++) {
        const w = Math.round(half * (1 - i * 0.2));
        const tall = i ? Math.round(size * 0.17) : Math.round(size * 0.42);
        px(g, body, x - w, top - tall, w * 2, tall);
        px(g, shade, x + Math.round(w * 0.5), top - tall, Math.round(w * 0.5), tall);
        for (let p = -w + 3; p < w - 2; p += 6) px(g, i || p % 4 ? shade : light, x + p, top - tall + 3, 2, tall - 4);
        px(g, light, x - w - 1, top - tall, w * 2 + 1, 1);
        px(g, shade, x - w - 1, top - tall + 1, w * 2 + 2, 1);
        // The little shrines
        if (i < 3) for (let p = -w; p <= w - 3; p += 6) {
            px(g, body, x + p, top - tall - 3, 4, 3);
            px(g, light, x + p + 1, top - tall - 4, 2, 1);
        }
        if (!i) px(g, lamp || shade, x - 3, top - Math.round(tall * 0.65), 6, Math.round(tall * 0.65));
        top -= tall;
    }
    // A narrow neck, and a low top with eight sides that flares at its edge
    const wide = Math.round(half * 0.5);
    px(g, shade, x - wide + 4, top - 4, wide * 2 - 8, 4);
    const tall = Math.round(wide * 0.75);
    const rim = top - 4;
    shape(g, body, [[x - wide - 2, rim], [x - wide + 1, rim - 3], [x - wide + 2, rim - tall * 0.6], [x - 3, rim - tall], [x + 3, rim - tall], [x + wide - 2, rim - tall * 0.6], [x + wide - 1, rim - 3], [x + wide + 2, rim]]);
    shape(g, shade, [[x + wide * 0.4, rim], [x + wide * 0.3, rim - tall * 0.9], [x + wide - 2, rim - tall * 0.6], [x + wide - 1, rim - 3], [x + wide + 2, rim]]);
    px(g, light, x - wide - 2, rim - 1, wide + 2, 1);
    px(g, light, x - 2, rim - 6, 4, 1);
    px(g, light, x - 3, rim - 5, 1, 4);
    px(g, light, x + 2, rim - 5, 1, 4);
    finial(g, x, rim - tall, tone);
}

function palm(g, x, y, tall, [shade, body, light], bend = 1) {
    for (let i = 0; i < tall; i++) px(g, i % 4 ? body : shade, x + Math.round(bend * (i / tall) ** 2 * 6), y - i, 2, 1);
    const cx = x + bend * 6 + 1;
    const cy = y - tall;
    for (const [dx, dy] of [[-11, 3], [-10, -3], [-5, -7], [4, -7], [10, -3], [11, 3]]) {
        for (let i = 0; i <= 10; i++) {
            const t = i / 10;
            px(g, dy < 0 ? light : body, cx + dx * t, cy + dy * t + t * t * 5, 2, 2);
        }
    }
    px(g, shade, cx - 1, cy, 3, 3);
}

/** An areca palm: thin and straight, as in the gardens of Banavasi. */
function areca(g, x, y, tall, [shade, body, light]) {
    px(g, shade, x, y - tall, 1, tall);
    for (const [dx, dy] of [[-6, 2], [-5, -3], [0, -6], [5, -3], [6, 2]]) {
        for (let i = 0; i <= 6; i++) px(g, dy < -2 ? light : body, x + (dx * i) / 6, y - tall + (dy * i) / 6 + (i * i) / 14, 1, 2);
    }
}

function bush(g, x, y, r, [shade, body, light]) {
    // Light only on its top edge, in leaves
    ball(g, light, x, y - r * 0.4 - 1, r);
    ball(g, body, x + 1, y - r * 0.4, r);
    for (let i = 0; i < r; i++) px(g, i % 3 ? body : shade, x - r * 0.7 + hash(i, 1, r) * r * 1.4, y - r * 1.1 + hash(i, 2, r) * r, 2, 1);
}

function hut(g, x, y, size, [shade, body, light], lamp) {
    const half = Math.round(size / 2);
    const wall = Math.round(size * 0.35);
    px(g, body, x - half, y - wall, half * 2, wall);
    px(g, lamp || shade, x - 2, y - wall + 3, 5, wall - 3);
    shape(g, light, [[x - half - 5, y - wall + 2], [x - 2, y - wall - size * 0.5], [x + 2, y - wall - size * 0.5], [x + half + 5, y - wall + 2]]);
    for (let i = -half; i < half; i += 4) px(g, shade, x + i, y - wall, 1, 3);
}

/** The bull at rest on a stand, as before every temple of Shiva. size: how long it is. */
function bull(g, x, y, size, [shade, body, light]) {
    const u = size / 24;
    const part = (color, a, b, w, h) => px(g, color, x + a * u, y - b * u, Math.max(1, w * u), Math.max(1, h * u));
    part(shade, -2, 4, 28, 4);
    part(light, -2, 4, 28, 1);
    part(body, 0, 12, 20, 8);
    part(body, 2, 14, 15, 3);
    part(body, 11, 17, 5, 4); // the hump
    part(light, 11, 17, 4, 1);
    part(light, 2, 14, 9, 1);
    part(body, 17, 18, 6, 9);
    part(body, 21, 15, 4, 4);
    part(light, 17, 20, 1, 3);
    part(light, 22, 20, 1, 3);
    part(shade, 4, 9, 14, 1); // a garland of bells
    part(body, 12, 6, 10, 2);
}

/** Stones for those who fell in battle: a round head, and pictures in rows. */
function heroStone(g, x, y, tall, [shade, body, light]) {
    const w = Math.round(tall * 0.45);
    px(g, body, x, y - tall + 2, w, tall);
    px(g, body, x + 2, y - tall, w - 4, 2);
    px(g, light, x, y - tall + 2, 1, tall);
    px(g, light, x + 2, y - tall, w - 5, 1);
    for (let i = 1; i < 4; i++) {
        px(g, shade, x + 2, y - tall + 2 + (i * tall) / 4, w - 3, 1);
        px(g, light, x + 3 + i, y - tall - 2 + (i * tall) / 4, 2, 3);
    }
}

/** Granite in heaps, as all over the Deccan. */
function boulders(g, x, y, size, [shade, body, light]) {
    for (const [dx, dy, r] of [[-0.7, 0.3, 0.45], [0.7, 0.28, 0.5], [0, 0.36, 0.5], [-0.3, 0.95, 0.38], [0.35, 1, 0.34], [0.05, 1.5, 0.28]]) {
        const [cx, cy, big] = [x + dx * size, y - dy * size, r * size];
        ball(g, shade, cx + 1, cy + 1, big);
        ball(g, light, cx, cy - 1, big - 0.5);
        ball(g, body, cx + 1, cy, big - 1);
    }
}

/** A banyan: one wide, low crown, a thick trunk, and roots that come down from it. */
function banyan(g, x, y, size, [shade, body, light]) {
    for (const i of [-3.6, -2.5, -1.6, 1.5, 2.3, 3.5]) px(g, shade, x + i * size * 0.16, y - size * 0.5, Math.abs(i) < 2 ? 3 : 2, size * 0.5);
    shape(g, body, [[x - size * 0.17, y], [x - size * 0.08, y - size * 0.3], [x - size * 0.2, y - size * 0.6], [x + size * 0.2, y - size * 0.6], [x + size * 0.08, y - size * 0.3], [x + size * 0.17, y]]);
    for (const i of [-0.07, 0, 0.06]) px(g, shade, x + i * size, y - size * 0.45, 1, size * 0.45);
    // The crown in one piece: light only along its top, shade under it
    const blobs = Array.from({ length: 13 }, (_, i) => {
        const t = (i - 6) / 6;
        return [x + t * size * 0.78, y - size * (0.6 + 0.24 * Math.sqrt(1 - t * t * 0.9)) + hash(i, 4, 7) * size * 0.06, size * (0.13 + 0.07 * (1 - Math.abs(t)))];
    });
    for (const [cx, cy, r] of blobs) ball(g, shade, cx, cy + 3, r);
    for (const [cx, cy, r] of blobs) ball(g, light, cx, cy - 1, r);
    for (const [cx, cy, r] of blobs) ball(g, body, cx, cy + 1, r);
    px(g, body, x - size * 0.66, y - size * 0.68, size * 1.32, size * 0.14);
    for (let k = 0; k < 46; k++) {
        const t = hash(k, 1, 8) * 2 - 1;
        px(g, k % 3 ? shade : light, x + t * size * 0.7, y - size * (0.58 + hash(k, 2, 9) * 0.3 * Math.sqrt(1 - t * t)), 3, 1);
    }
}

function banana(g, x, y, tall, [shade, body, light]) {
    px(g, shade, x, y - tall * 0.5, 2, tall * 0.5);
    for (const [dx, up] of [[-10, 0.7], [-6, 1], [1, 1.1], [7, 0.95], [10, 0.65]]) {
        for (let i = 0; i <= 8; i++) {
            const t = i / 8;
            px(g, i % 3 ? body : light, x + dx * t, y - tall * (0.5 + (up - 0.5) * Math.sin(t * 2)), 3, 3 + Math.sin(t * 3) * 2);
        }
    }
}

/** A tall free pillar with a small shrine on it, as before the temples of the Jains. */
function pillar(g, x, y, tall, tone) {
    const [shade, body, light] = tone;
    px(g, body, x - 5, y - 6, 11, 6);
    px(g, light, x - 5, y - 6, 11, 1);
    px(g, body, x - 2, y - tall, 5, tall);
    px(g, light, x - 2, y - tall, 1, tall);
    for (let i = 1; i < 5; i++) px(g, shade, x - 3, y - (tall * i) / 5, 7, 1);
    px(g, body, x - 5, y - tall - 3, 11, 3);
    px(g, light, x - 5, y - tall - 3, 11, 1);
    px(g, body, x - 3, y - tall - 9, 7, 6);
    px(g, shade, x - 1, y - tall - 8, 3, 5);
    finial(g, x, y - tall - 9, tone);
}

/** An elephant of stone, as in the court at Ellora. */
function stoneElephant(g, x, y, size, [shade, body, light]) {
    const u = size / 20;
    const part = (color, a, b, w, h) => px(g, color, x + a * u, y - b * u, Math.max(1, w * u), Math.max(1, h * u));
    part(shade, -2, 3, 26, 3);
    part(light, -2, 3, 26, 1);
    part(body, 0, 16, 15, 9);
    part(light, 2, 17, 11, 1);
    for (const a of [0, 4, 9, 12]) part(body, a, 8, 3, 5);
    part(body, 13, 18, 7, 8);
    part(shade, 13, 16, 3, 5);
    part(body, 18, 12, 2, 9);
}

/** A cliff with halls cut into it. */
function cliff(g, x, y, width, tall, [shade, body, light], lamp) {
    for (let i = 0; i < width; i += 2) {
        const top = y - tall + Math.round(hash(i >> 3, 2, width) * 9) + Math.round(8 * Math.max(0, 1 - Math.min(i, width - i) / 14));
        px(g, body, x + i, top, 2, y - top);
        px(g, light, x + i, top, 2, 2);
        if (hash(i, 7, width) < 0.3) px(g, shade, x + i, top + 6, 1, 10 + hash(i, 8) * 16);
    }
    for (const [row, high] of [[14, 11], [34, 13]]) {
        if (row > tall - 12) continue;
        px(g, lamp || shade, x + 16, y - row, width - 32, high);
        for (let p = 16; p <= width - 32; p += 9) {
            px(g, body, x + p, y - row, 4, high);
            px(g, light, x + p, y - row, 1, high);
            px(g, body, x + p - 1, y - row, 6, 2);
        }
        px(g, light, x + 14, y - row - 1, width - 28, 1);
    }
}

/** Halls of the capital: galleries of pillars, and a gatehouse. */
function palace(g, x, y, width, tall, tone, lamp) {
    const [shade, body, light] = tone;
    px(g, body, x, y - tall, width, tall);
    px(g, light, x - 2, y - tall - 2, width + 4, 2);
    const floors = Math.floor(tall / 16);
    for (let f = 0; f < floors; f++) {
        const top = y - tall + 4 + f * 16;
        px(g, lamp && (f + width) % 2 ? lamp : shade, x + 4, top, width - 8, 9);
        for (let p = 4; p < width - 5; p += 7) px(g, body, x + p, top, 3, 9);
        px(g, light, x, top + 11, width, 1);
    }
    // A long round vault, an arch in its middle and at its ends, pots along its ridge
    const high = 15;
    for (let i = 0; i < high; i++) {
        const t = i / high;
        const side = 3 + Math.round(11 * (1 - Math.sqrt(1 - t * t)));
        px(g, body, x + side, y - tall - 3 - i, width - side * 2, 1);
        px(g, light, x + side, y - tall - 3 - i, 1, 1);
    }
    px(g, light, x + 12, y - tall - 3 - high, width - 24, 1);
    for (let p = 10; p < width - 8; p += 6) px(g, shade, x + p, y - tall - 15, 1, 12);
    for (const [cx, r] of [[x + 11, 4], [x + width - 12, 4], [x + Math.round(width / 2), 6]]) {
        ball(g, light, cx, y - tall - 2 - r, r + 1);
        ball(g, shade, cx, y - tall - 2 - r, r - 0.5);
    }
    px(g, body, x - 3, y - tall - 3, width + 6, 3);
    for (let p = 14; p < width - 12; p += 12) {
        px(g, light, x + p, y - tall - 6 - high, 1, 3);
        px(g, body, x + p - 1, y - tall - 4 - high, 3, 1);
    }
}

function staff(g, x, y, tall, [, body, light], cloth) {
    px(g, body, x, y - tall, 1, tall);
    for (let i = 0; i < 12; i++) px(g, cloth, x + 1 + i, y - tall + Math.round(Math.sin(i / 2.4)), 1, Math.max(1, 6 - Math.floor(i / 2)));
    px(g, light, x, y - tall - 1);
}

const WIDE = 420; // dots until the outline of a place repeats
const TALL = 150;

/** far: what is built. near: what grows, or stands, in front of it. */
const OUTLINES = {
    kadamba: {
        far(g, tone, lamp) {
            kadambaTower(g, 62, TALL, 54, tone, lamp);
            kadambaTower(g, 118, TALL, 30, tone);
            kadambaTower(g, 262, TALL, 72, tone, lamp);
            kadambaTower(g, 322, TALL, 34, tone, lamp);
            banyan(g, 222, TALL, 62, tone);
            for (const [x, tall] of [[16, 48], [24, 60], [160, 62], [170, 50], [180, 68], [360, 58], [370, 72], [382, 52], [404, 64]]) areca(g, x, TALL, tall, tone);
        },
        near(g, tone) {
            for (let i = 0; i < 20; i++) bush(g, 10 + i * 21, TALL, 9 + hash(i, 4) * 8, tone);
            for (const [x, tall, bend] of [[90, 54, 1], [352, 50, 1]]) palm(g, x, TALL, tall, tone, bend);
            bull(g, 196, TALL - 8, 40, tone);
            for (const [x, tall] of [[20, 26], [36, 32], [54, 24]]) heroStone(g, x, TALL, tall, tone);
            for (const x of [130, 288, 304]) banana(g, x, TALL - 4, 28, tone);
        }
    },
    village: {
        far(g, tone, lamp) {
            hut(g, 40, TALL, 34, tone, lamp);
            hut(g, 88, TALL, 26, tone);
            boulders(g, 300, TALL, 30, tone);
            banyan(g, 128, TALL, 76, tone);
            kadambaTower(g, 170, TALL, 42, tone, lamp);
            hut(g, 232, TALL, 30, tone, lamp);
            hut(g, 276, TALL, 38, tone);
            hut(g, 372, TALL, 28, tone, lamp);
            for (const [x, tall, bend] of [[336, 66, -1], [404, 50, -1]]) palm(g, x, TALL, tall, tone, bend);
        },
        near(g, tone) {
            for (let i = 0; i < 14; i++) bush(g, 12 + i * 30, TALL, 6 + hash(i, 5) * 8, tone);
            for (const [x, tall] of [[60, 30], [78, 38], [98, 28], [306, 34]]) heroStone(g, x, TALL, tall, tone);
            for (const x of [180, 196, 380]) banana(g, x, TALL - 4, 30, tone);
            boulders(g, 246, TALL, 16, tone);
            for (let x = 0; x < WIDE; x += 3) px(g, tone[x % 2 ? 1 : 2], x, TALL - 5 - hash(x, 6) * 7, 1, 12);
        }
    },
    ellora: {
        far(g, tone, lamp) {
            cliff(g, 0, TALL, 130, 84, tone, lamp);
            // The temple that was cut free of the mountain, between its two pillars
            vimana(g, 202, TALL, 88, tone, lamp);
            for (const x of [150, 254]) {
                px(g, tone[1], x - 3, TALL - 62, 6, 62);
                px(g, tone[2], x - 3, TALL - 62, 1, 62);
                for (const y of [60, 44, 28, 12]) px(g, tone[2], x - 4, TALL - y, 8, 2);
                finial(g, x, TALL - 62, tone);
            }
            cliff(g, 274, TALL, 146, 96, tone);
        },
        near(g, tone) {
            for (let x = 0; x < WIDE; x += 2) {
                const tall = 8 + Math.round(6 * Math.sin((x / WIDE) * Math.PI * 6) + hash(x >> 3, 9) * 9);
                px(g, tone[1], x, TALL - tall, 2, tall);
                px(g, tone[2], x, TALL - tall, 2, 1);
            }
            for (const x of [70, 330]) bush(g, x, TALL - 10, 7, tone);
            stoneElephant(g, 168, TALL - 8, 30, tone);
            stoneElephant(g, 220, TALL - 8, 30, tone);
            boulders(g, 20, TALL - 4, 14, tone);
            boulders(g, 376, TALL - 4, 18, tone);
        }
    },
    manyakheta: {
        far(g, tone, lamp) {
            const cloth = mix(tone[2], '#d0502e', 0.45);
            palace(g, 8, TALL, 76, 36, tone, lamp);
            vimana(g, 118, TALL, 66, tone, lamp);
            palace(g, 160, TALL, 96, 50, tone, lamp);
            palace(g, 184, TALL - 62, 46, 18, tone, lamp);
            vimana(g, 300, TALL, 84, tone, lamp);
            palace(g, 346, TALL, 66, 36, tone, lamp);
            for (const [x, y, tall] of [[46, 50, 22], [207, 94, 20], [380, 50, 22]]) staff(g, x, TALL - y, tall, tone, cloth);
        },
        near(g, tone) {
            // The wall of the city
            px(g, tone[1], 0, TALL - 18, WIDE, 18);
            px(g, tone[2], 0, TALL - 18, WIDE, 1);
            for (let x = 0; x < WIDE; x += 10) {
                px(g, tone[1], x, TALL - 23, 6, 5);
                px(g, tone[2], x, TALL - 23, 6, 1);
            }
            pillar(g, 98, TALL, 74, tone);
            pillar(g, 276, TALL, 62, tone);
            bull(g, 214, TALL - 23, 30, tone);
            for (const x of [30, 170, 310]) {
                px(g, tone[1], x, TALL - 32, 26, 32);
                px(g, tone[2], x, TALL - 32, 26, 2);
                px(g, tone[0], x + 20, TALL - 30, 6, 30);
            }
        }
    }
};

const outlineOf = (place, layer, hour, step) => sprite(`outline|${place}|${layer}|${hour}|${step}`, WIDE, TALL, (g) => {
    const [top, middle, low] = skyAt(hour, step);
    const dark = mix(top, '#0c0a1c', 0.45);
    const body = layer === 'far' ? mix(mix(middle, low, 0.3), dark, 0.52) : mix(mix(middle, low, 0.2), dark, 0.8);
    const tone = [mix(body, dark, 0.5), body, mix(body, low, layer === 'far' ? 0.34 : 0.2)];
    const lamp = isDark(hour) || hour === 'sunset' ? mix(body, '#f0a050', 0.5) : null;
    OUTLINES[place][layer](g, tone, lamp);
});

function hills(g, width, height, color, light, base, size, shift, flat) {
    for (let x = 0; x < width; x += 2) {
        const at = (Math.floor(x / 2) * 2 + shift) / size;
        let up = Math.sin(at) + 0.6 * Math.sin(at * 2.3 + 1) + 0.25 * Math.sin(at * 5.1);
        // The Deccan has flat tops, in steps
        if (flat) up = Math.round(Math.max(-0.9, Math.min(0.75, up * 1.5)) * 2.2) / 2.2;
        const y = Math.round((height * base - height * 0.1 * up) / 2) * 2;
        px(g, color, x, y, 2, height - y);
        px(g, light, x, y, 2, 2);
    }
}

const wrap = (value, size) => ((value % size) + size) % size;

function paint(g, width, height, { hour, place }, step, camX) {
    const look = HOURS[hour];
    const picture = sky(hour, step, height);
    for (let x = 0; x < width; x += 64) g.drawImage(picture, x, 0);
    const colors = skyAt(hour, step);
    const stars = look.stars + (HOURS[hourAfter(hour)].stars - look.stars) * (step / STEPS) * 0.8;
    if (stars > 0.05) {
        for (let i = 0; i < 90 * stars; i++) {
            const x = wrap(Math.floor(hash(i, 1, 5) * 997) - Math.floor(camX * 0.02), width);
            const blink = (Math.floor(gameState.levelFrames / 30) + i) % 11 === 0;
            px(g, `rgba(255, 250, 235, ${blink ? 0.3 : i % 4 ? 0.6 : 0.95})`, x, hash(i, 2, 5) * height * 0.6, 1, i % 9 === 0 ? 2 : 1);
        }
    }
    drawDisc(g, width, height, hour, step);
    const [top, middle, low] = colors;
    for (let i = 0; i < 5; i++) {
        const x = wrap(Math.floor(i * 137 - camX * (0.05 + i * 0.008) + gameState.levelFrames * 0.02), width + 90) - 90;
        g.globalAlpha *= 0.75;
        g.drawImage(cloud(i % 3, mix(middle, low, 0.55), mix(low, '#ffffff', 0.3)), x, Math.round(height * (0.16 + hash(i, 3) * 0.3)));
        g.globalAlpha /= 0.75;
    }
    const dark = mix(top, '#0c0a1c', 0.45);
    const far = mix(mix(middle, low, 0.45), dark, 0.28);
    hills(g, width, height, far, mix(far, low, 0.3), 0.66, 92, Math.floor(camX * 0.08 / 2) * 2, place === 'ellora' || place === 'manyakheta');
    for (const [layer, speed, base] of [['far', 0.18, 0.86], ['near', 0.34, 0.97]]) {
        const outline = outlineOf(place, layer, hour, step);
        const foot = Math.round(height * base);
        px(g, mix(mix(mix(middle, low, layer === 'far' ? 0.3 : 0.2), dark, layer === 'far' ? 0.52 : 0.8), dark, 0.15), 0, foot, width, height - foot);
        for (let x = -wrap(Math.floor(camX * speed), WIDE); x < width; x += WIDE) g.drawImage(outline, x, foot - TALL);
    }
}

let shown = null;
let previous = null;
let fade = 1;

const now = () => ({ hour: HOURS[gameState.scenery] ? gameState.scenery : 'morning', place: OUTLINES[gameState.place] ? gameState.place : 'kadamba' });

/** How much of the level is behind the player: the sky goes by it. */
function progress() {
    if (gameState.isInfinite) return 0;
    const wide = gameState.levelWidth * TILE_SIZE;
    const tall = gameState.rows * TILE_SIZE;
    const part = tall > wide * 0.7 ? 1 - player.y / tall : player.x / wide;
    return Math.round(Math.max(0, Math.min(1, part)) * STEPS);
}

/** The sky and the outlines; one scene fades into the next. */
export function drawBackground(g, width, height, camX) {
    const scene = now();
    if (!shown || scene.hour !== shown.hour || scene.place !== shown.place) {
        previous = shown;
        shown = scene;
        fade = previous ? 0 : 1;
    }
    if (fade < 1 && previous) paint(g, width, height, previous, 0, camX);
    g.globalAlpha = fade;
    paint(g, width, height, scene, progress(), camX);
    g.globalAlpha = 1;
    fade = Math.min(1, fade + 0.02);
}

/** Shows the level's scene at once, with no fade: for the level editor. */
export function settleBackground() {
    shown = now();
    fade = 1;
}

const FALL_TIME = 70; // steps until a piece of ground is gone
let band = null; // what is falling, as it stood

/**
 * What the collapse has reached, between the dots left and gone: slice after slice of it slides down and fades.
 * draw(to, from) draws the world from the dot from up to gone, as it stood.
 */
export function drawFalling(g, { left, gone, top, height, draw }) {
    const { wall, levelFrames } = gameState;
    const ageOf = (x) => levelFrames - wall.fell.get(x);
    let from = gone;
    while (from > left && ageOf(from - 1) < FALL_TIME) from--;
    if (from >= gone) return;

    const wide = gone - from;
    if (!band) band = canvasOf(wide, height);
    if (band.width < wide || band.height !== height) Object.assign(band, { width: Math.max(band.width, wide), height });
    const b = band.getContext('2d');
    b.clearRect(0, 0, band.width, height);
    b.save();
    b.beginPath();
    b.rect(0, 0, wide, height);
    b.clip();
    b.translate(-from, -top);
    draw(b, from);
    b.restore();

    g.save();
    for (let x = from; x < gone; x++) {
        const age = ageOf(x);
        g.globalAlpha = Math.min(1, (1 - age / FALL_TIME) * 1.6);
        g.drawImage(band, x - from, 0, 1, height, x, top + Math.round(0.11 * age ** 2), 1, height);
    }
    g.restore();
}
