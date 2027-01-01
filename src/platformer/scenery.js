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

/** Mouldings of a base, from the ground up: a foot, a round course, a neck and a ledge. */
function plinth(g, x, y, half, tall, [shade, body, light]) {
    px(g, body, x - half, y - tall, half * 2, tall);
    px(g, light, x - half, y - tall, half * 2, 1);
    px(g, shade, x - half, y - tall + 2, half * 2, 1);
    px(g, shade, x - half, y - 3, half * 2, 1);
    px(g, light, x - half, y - 2, half * 2, 1);
}

/** A row of elephants that carry a temple on their backs, each seen from the front. */
function bearers(g, x, y, half, [shade, body, light]) {
    px(g, shade, x - half, y - 11, half * 2, 11);
    for (let p = -half + 1; p <= half - 8; p += 9) {
        px(g, body, x + p, y - 9, 7, 6);
        px(g, light, x + p + 1, y - 10, 5, 1);
        px(g, body, x + p + 1, y - 3, 2, 3);
        px(g, body, x + p + 4, y - 3, 2, 3);
        px(g, light, x + p + 3, y - 8, 1, 7);
    }
    px(g, light, x - half - 1, y - 12, half * 2 + 2, 1);
}

/** A wall of half pillars with brackets, and niches between them. */
function pilasters(g, x, y, half, tall, [shade, body, light]) {
    px(g, body, x - half, y - tall, half * 2, tall);
    px(g, shade, x + Math.round(half * 0.55), y - tall, half - Math.round(half * 0.55), tall);
    for (let p = -half; p <= half - 2; p += 7) {
        px(g, light, x + p, y - tall, 1, tall);
        px(g, shade, x + p + 2, y - tall + 2, 1, tall - 2);
        px(g, light, x + p, y - tall + 2, 3, 1);
        if (tall > 9 && p + 7 <= half - 2) px(g, shade, x + p + 4, y - tall + 4, 2, tall - 6);
    }
}

/** An eave bent like a leaf, with horseshoe windows on it. */
function eave(g, x, y, half, [shade, body, light]) {
    px(g, shade, x - half - 2, y, half * 2 + 4, 1);
    px(g, body, x - half - 2, y - 2, half * 2 + 4, 2);
    px(g, light, x - half - 1, y - 3, half * 2 + 2, 1);
    for (let p = -half + 3; p < half - 2; p += 7) {
        px(g, light, x + p, y - 3, 3, 3);
        px(g, shade, x + p + 1, y - 2, 1, 2);
    }
}

/** What crowns a shrine: a dome with eight sides, as at Ellora, or with four, as at Pattadakal. */
function crown(g, x, y, r, eight, tone) {
    const [shade, body, light] = tone;
    const tall = Math.round(r * (eight ? 0.95 : 1.05));
    px(g, shade, x - r + 3, y - 3, r * 2 - 6, 3);
    const foot = y - 3;
    for (let i = 0; i < tall; i++) {
        const t = i / tall;
        const wide = i < 2 ? r + 2 - i : Math.round(r * Math.sqrt(Math.max(0.05, 1 - t ** 2.4)) * 0.98);
        px(g, body, x - wide, foot - i, wide * 2, 1);
        px(g, light, x - wide, foot - i, 1, 1);
        px(g, shade, x + Math.round(wide * (eight ? 0.42 : 0.62)), foot - i, wide - Math.round(wide * (eight ? 0.42 : 0.62)), 1);
        if (eight) px(g, light, x - Math.round(wide * 0.42), foot - i, 1, 1);
    }
    // The large window in its face
    const w = Math.max(2, Math.round(r * 0.3));
    ball(g, light, x, foot - w, w + 0.5);
    ball(g, shade, x, foot - w, w - 0.6);
    finial(g, x, foot - tall, tone);
}

/** A southern tower: storeys of half pillars, each under an eave and a row of little shrines, square at the corners and long between. */
function vimana(g, x, y, size, tone, lamp, { eight = false, storeys = 3, carried = false } = {}) {
    const [shade, body, light] = tone;
    const half = Math.round(size * 0.44);
    const foot = carried ? 12 : 7;
    if (carried) bearers(g, x, y, half + 3, tone);
    else plinth(g, x, y, half + 3, foot, tone);
    let top = y - foot;
    for (let i = 0; i < storeys; i++) {
        const w = Math.round(half * (1 - i * 0.21));
        const tall = i ? Math.max(5, Math.round(size * 0.1)) : Math.round(size * 0.3);
        pilasters(g, x, top, w, tall, tone);
        if (!i) {
            px(g, light, x - 5, top - Math.round(tall * 0.8), 10, 1);
            px(g, lamp || shade, x - 3, top - Math.round(tall * 0.75), 6, Math.round(tall * 0.75));
        }
        top -= tall;
        eave(g, x, top, w, tone);
        top -= 3;
        // Behind the little shrines stands the wall of the next storey
        const next = Math.round(half * (1 - (i + 1) * 0.21));
        px(g, shade, x - next, top - 5, next * 2, 5);
        for (const side of [-w, w - 5]) {
            px(g, body, x + side, top - 4, 5, 4);
            px(g, light, x + side, top - 5, 4, 1);
            px(g, light, x + side + 2, top - 7, 1, 2);
        }
        const long = Math.max(4, Math.round(w * 0.42));
        px(g, body, x - long, top - 4, long * 2, 4);
        px(g, light, x - long + 1, top - 5, long * 2 - 2, 1);
        px(g, shade, x - 1, top - 3, 2, 3);
        top -= 4;
    }
    crown(g, x, top, Math.round(half * 0.46), eight, tone);
}

/** An open hall: a plinth, pillars with brackets, a deep eave and a flat roof. */
function hall(g, x, y, width, tall, tone, lamp) {
    const [shade, body, light] = tone;
    const half = Math.round(width / 2);
    plinth(g, x, y, half + 2, 6, tone);
    const high = tall - 6;
    px(g, lamp || shade, x - half, y - tall, half * 2, high);
    for (let p = -half; p <= half - 3; p += 8) {
        px(g, body, x + p, y - tall, 3, high);
        px(g, light, x + p, y - tall, 1, high);
        px(g, body, x + p - 1, y - tall, 5, 2);
        px(g, body, x + p - 1, y - 6 - Math.round(high * 0.4), 5, 2);
    }
    // A low wall to sit against
    px(g, body, x - half, y - 11, half * 2, 5);
    px(g, light, x - half, y - 11, half * 2, 1);
    eave(g, x, y - tall, half + 1, tone);
    px(g, body, x - half + 2, y - tall - 5, half * 2 - 4, 2);
}

/** A small lion on its feet, as on the roof at Ellora. way: where it looks. */
function roofLion(g, x, y, way, [, body, light]) {
    const part = (color, a, b, w, h) => px(g, color, way > 0 ? x + a : x - a - w, y - b, w, h);
    part(body, -4, 5, 7, 3);
    part(body, -4, 2, 2, 2);
    part(body, 1, 2, 2, 2);
    part(body, 1, 8, 4, 5);
    part(light, 1, 8, 3, 1);
    part(light, -5, 8, 1, 4);
}

/** The temple cut from the mountain at Ellora, from the side: gatehouse, bull's pavilion, hall and shrine, with bridges between. */
function kailasa(g, x, y, tone, lamp) {
    const [shade, body, light] = tone;
    const deck = y - 34; // the floor that the bridges lead to
    // What all of it stands on, held up by elephants
    px(g, body, x + 78, deck, 122, 22);
    pilasters(g, x + 139, y - 12, 61, 22, tone);
    bearers(g, x + 139, y, 62, tone);
    px(g, light, x + 76, deck, 126, 1);
    // The gatehouse, of two storeys
    pilasters(g, x + 15, y, 14, 32, tone);
    px(g, lamp || shade, x + 11, y - 16, 8, 16);
    eave(g, x + 15, y - 32, 14, tone);
    pilasters(g, x + 15, y - 35, 12, 14, tone);
    eave(g, x + 15, y - 49, 12, tone);
    px(g, body, x + 6, y - 57, 18, 6);
    px(g, light, x + 7, y - 58, 16, 1);
    for (const p of [9, 15, 21]) px(g, light, x + p, y - 61, 1, 3);
    // The pavilion of the bull, solid below and open above
    pilasters(g, x + 52, y, 15, 34, tone);
    eave(g, x + 52, deck, 15, tone);
    hall(g, x + 52, deck - 2, 26, 22, tone, lamp);
    crown(g, x + 52, deck - 28, 6, false, tone);
    // Bridges
    for (const [from, wide] of [[29, 8], [67, 11]]) {
        px(g, body, x + from, deck, wide, 4);
        px(g, light, x + from, deck, wide, 1);
    }
    // The hall: a flat roof with a lotus cut in it, and lions round that
    pilasters(g, x + 110, deck, 30, 26, tone);
    for (const p of [90, 110, 130]) px(g, lamp || shade, x + p - 3, deck - 18, 6, 11);
    eave(g, x + 110, deck - 26, 31, tone);
    px(g, body, x + 82, deck - 31, 56, 2);
    for (let i = 0; i < 4; i++) px(g, i % 2 ? light : body, x + 110 - 13 + i * 3, deck - 32 - i, 26 - i * 6, 1);
    roofLion(g, x + 88, deck - 31, -1, tone);
    roofLion(g, x + 131, deck - 31, 1, tone);
    vimana(g, x + 170, deck + 6, 68, tone, null, { eight: true });
}

/** One of the two pillars that stand free in the court at Ellora: square, in carved courses, a trident on top. */
function courtPillar(g, x, y, tall, [shade, body, light]) {
    px(g, body, x - 5, y - 9, 11, 9);
    px(g, light, x - 5, y - 9, 11, 1);
    px(g, body, x - 3, y - tall, 7, tall);
    px(g, light, x - 3, y - tall, 1, tall);
    px(g, shade, x + 2, y - tall, 2, tall);
    for (let i = 14; i < tall - 4; i += 10) {
        px(g, light, x - 4, y - i, 9, 1);
        px(g, shade, x - 4, y - i + 1, 9, 1);
        px(g, shade, x - 1, y - i - 5, 2, 3);
    }
    px(g, body, x - 5, y - tall - 3, 11, 3);
    px(g, light, x - 5, y - tall - 3, 11, 1);
    // The trident: a bar that bends up into two prongs, and a longer one between
    px(g, body, x, y - tall - 15, 1, 12);
    px(g, body, x - 3, y - tall - 8, 7, 1);
    for (const p of [-4, 4]) px(g, body, x + p, y - tall - 13, 1, 5);
}

/** Small shrines round one hall, as at Kuknur. */
function shrineGroup(g, x, y, tone, lamp) {
    vimana(g, x + 24, y, 40, tone, lamp, { storeys: 2 });
    vimana(g, x + 104, y, 40, tone, lamp, { storeys: 2 });
    hall(g, x + 64, y, 44, 20, tone, lamp);
    vimana(g, x + 64, y - 20, 30, tone, null, { storeys: 1 });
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
    const roof = (up) => [[x - half - 5, y - wall + 2 - up], [x - 2, y - wall - size * 0.5 - up], [x + 2, y - wall - size * 0.5 - up], [x + half + 5, y - wall + 2 - up]];
    shape(g, light, roof(1));
    shape(g, body, roof(0));
    for (let i = 1; i < 4; i++) px(g, shade, x - (half * i) / 4, y - wall - size * 0.5 * (1 - i / 4) + 1, (half * i) / 2, 1);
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

/** The kadamba, which the dynasty is named after: a straight trunk, leaves in layers, and flowers like golden balls. */
function kadambaTree(g, x, y, size, [shade, body, light]) {
    const gold = mix(light, '#e8a838', 0.4);
    px(g, body, x - 2, y - size * 0.6, 4, size * 0.6);
    px(g, shade, x + 1, y - size * 0.6, 1, size * 0.6);
    for (const way of [-1, 1]) for (let i = 0; i < 8; i++) px(g, body, x + way * i, y - size * 0.42 - i * 0.7, 2, 2);
    for (const [up, wide, r] of [[0.52, 0.34, 0.13], [0.72, 0.24, 0.13], [0.9, 0.08, 0.12]]) {
        for (const [color, dy, less] of [[shade, 2, 0], [light, -1, 0], [body, 1, 0]]) {
            for (let t = -1; t <= 1; t += 0.5) ball(g, color, x + t * size * wide, y - size * (up - Math.abs(t) * 0.04) + dy, size * r - less);
        }
    }
    for (let k = 0; k < 13; k++) {
        const up = hash(k, 3, 12);
        const at = [Math.round(x + (hash(k, 4, 12) * 2 - 1) * size * (0.4 - up * 0.26)), Math.round(y - size * (0.48 + up * 0.48))];
        px(g, gold, at[0], at[1], 2, 2);
    }
}

/** Garuda, the eagle on the seals of the Rashtrakutas, kneeling on a pillar with his wings spread. */
function garudaPillar(g, x, y, tall, tone) {
    const [shade, body, light] = tone;
    px(g, body, x - 5, y - 6, 11, 6);
    px(g, body, x - 2, y - tall, 5, tall);
    px(g, light, x - 2, y - tall, 1, tall);
    for (let i = 1; i < 5; i++) px(g, shade, x - 3, y - (tall * i) / 5, 7, 1);
    px(g, body, x - 6, y - tall - 3, 13, 3);
    px(g, light, x - 6, y - tall - 3, 13, 1);
    const rows = ['......ll.......', '.....llll......', '.....lblbb.....', 'l....bbb......l', 'll..lbbbbl...ll', 'blllbbbbbblllbb', '.blbbbbbbbbblb.', '..bb.bbbb.bb...', '.....bbbb......', '....bbbbbb.....', '...bbb..bbb....'];
    rows.forEach((row, r) => [...row].forEach((dot, c) => { if (dot !== '.') px(g, dot === 'l' ? light : body, x - 7 + c, y - tall - 14 + r); }));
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
    const round = (color, a, b, r) => ball(g, color, x + a * u, y - b * u, r * u);
    part(shade, -2, 3, 26, 3);
    part(light, -2, 3, 26, 1);
    round(light, 7, 12.4, 5.6);
    round(body, 7, 11.8, 5.6);
    part(body, 2, 13, 11, 6);
    for (const a of [1.5, 5, 9, 12]) part(body, a, 9, 2.6, 6.2);
    round(light, 15.4, 14.8, 3.9);
    round(body, 15.6, 14.2, 3.9);
    round(shade, 13.4, 13.4, 2.6); // the ear
    round(body, 13, 13.2, 2);
    part(body, 17.6, 14, 2.2, 8);
    part(body, 18.6, 7, 2.4, 1.6);
    part(light, 17, 11, 3.4, 0.8);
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

/**
 * A hall of the capital. None still stands, so it follows the halls carved in stone: open galleries of pillars,
 * each storey set back from the one below it, under a long round roof with a horseshoe gable at each end.
 */
function palace(g, x, y, width, storeys, tone, lamp) {
    const [shade, body, light] = tone;
    const mid = x + Math.round(width / 2);
    const back = Math.round(width * 0.11);
    let half = Math.round(width / 2);
    plinth(g, mid, y, half + 2, 7, tone);
    let foot = y - 7;
    for (let f = 0; f < storeys; f++) {
        const tall = f ? 13 : 17;
        px(g, lamp || shade, mid - half, foot - tall, half * 2, tall);
        // Pillars: a square foot, a round cushion, and brackets that hold up the eave
        const gaps = Math.max(2, Math.round((half * 2 - 4) / 11));
        for (let i = 0; i <= gaps; i++) {
            const p = mid - half + Math.round((i * (half * 2 - 4)) / gaps);
            px(g, body, p, foot - tall, 4, tall);
            px(g, light, p, foot - tall, 1, tall);
            px(g, body, p - 2, foot - tall, 8, 2);
            px(g, light, p - 1, foot - tall + 4, 6, 1);
            px(g, body, p - 1, foot - 3, 6, 3);
        }
        // The parapet of the gallery, in small posts
        px(g, body, mid - half, foot - 4, half * 2, 4);
        px(g, light, mid - half, foot - 5, half * 2, 1);
        for (let p = -half + 2; p < half - 1; p += 4) px(g, shade, mid + p, foot - 3, 1, 2);
        foot -= tall;
        eave(g, mid, foot, half + 2, tone);
        foot -= 3;
        if (f < storeys - 1) {
            // Little shrines on the edge of the roof
            for (const side of [-half, half - 7]) {
                px(g, body, mid + side, foot - 4, 7, 4);
                px(g, light, mid + side + 1, foot - 5, 5, 1);
                px(g, light, mid + side + 3, foot - 7, 1, 2);
            }
            half -= back;
        }
    }
    // The roof, its ends a little wider than its foot, and pots along the ridge
    const long = half - 3;
    const high = Math.max(9, Math.round(half * 0.36));
    for (let i = 0; i < high; i++) {
        const t = i / high;
        const in_ = Math.round(3 * (1 - Math.sqrt(1 - t * t)));
        px(g, i < high * 0.55 ? body : light, mid - long + in_, foot - 1 - i, (long - in_) * 2, 1);
    }
    for (let p = -long + 6; p < long - 4; p += 5) px(g, shade, mid + p, foot - high + 1, 1, high - 1);
    for (const way of [-1, 1]) {
        const r = Math.round(high * 0.42);
        ball(g, light, mid + way * (long - 1), foot - r, r + 1);
        ball(g, shade, mid + way * (long - 1), foot - r, r - 1);
        px(g, light, mid + way * (long - 1), foot - r * 2 - 3, 1, 3);
    }
    for (let p = -long + 9; p <= long - 8; p += 9) {
        px(g, body, mid + p - 1, foot - high - 2, 3, 2);
        px(g, light, mid + p, foot - high - 4, 1, 2);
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
            palm(g, 90, TALL, 54, tone, 1);
            kadambaTree(g, 356, TALL, 62, tone);
            bull(g, 196, TALL - 8, 40, tone);
            for (const [x, tall] of [[20, 26], [36, 32], [54, 24]]) heroStone(g, x, TALL, tall, tone);
            for (const x of [130, 288, 304]) banana(g, x, TALL - 4, 28, tone);
        }
    },
    village: {
        far(g, tone, lamp) {
            hut(g, 40, TALL, 34, tone, lamp);
            hut(g, 88, TALL, 26, tone);
            boulders(g, 322, TALL, 26, tone);
            banyan(g, 124, TALL, 72, tone);
            shrineGroup(g, 168, TALL, tone, lamp);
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
            // The mountain, and the temple that was cut free of it from the top down
            cliff(g, 318, TALL, 102, 104, tone, lamp);
            cliff(g, 0, TALL, 78, 92, tone, lamp);
            kailasa(g, 88, TALL, tone, lamp);
            for (const x of [122, 158]) courtPillar(g, x, TALL, 70, tone);
        },
        near(g, tone) {
            for (let x = 0; x < WIDE; x += 2) {
                const tall = 8 + Math.round(6 * Math.sin((x / WIDE) * Math.PI * 6) + hash(x >> 3, 9) * 9);
                px(g, tone[1], x, TALL - tall, 2, tall);
                px(g, tone[2], x, TALL - tall, 2, 1);
            }
            for (const x of [70, 330]) bush(g, x, TALL - 10, 7, tone);
            stoneElephant(g, 54, TALL - 8, 30, tone);
            stoneElephant(g, 296, TALL - 8, 30, tone);
            boulders(g, 20, TALL - 4, 14, tone);
            boulders(g, 376, TALL - 4, 18, tone);
        }
    },
    manyakheta: {
        far(g, tone, lamp) {
            const cloth = mix(tone[2], '#d0502e', 0.45);
            palace(g, 6, TALL, 74, 2, tone, lamp);
            hall(g, 102, TALL, 30, 24, tone, lamp);
            vimana(g, 134, TALL, 54, tone, lamp, { storeys: 2 });
            palace(g, 162, TALL, 94, 4, tone, lamp);
            hall(g, 268, TALL, 26, 28, tone, lamp);
            vimana(g, 310, TALL, 76, tone, lamp);
            palace(g, 350, TALL, 62, 2, tone, lamp);
            for (const [x, y, tall] of [[43, 56, 20], [209, 88, 20], [381, 56, 20]]) staff(g, x, TALL - y, tall, tone, cloth);
        },
        near(g, tone) {
            // The eagle of the kings, a pillar before a temple, and the wall of the city
            garudaPillar(g, 90, TALL, 72, tone);
            pillar(g, 262, TALL, 66, tone);
            px(g, tone[1], 0, TALL - 18, WIDE, 18);
            px(g, tone[2], 0, TALL - 18, WIDE, 1);
            for (let x = 0; x < WIDE; x += 10) {
                px(g, tone[1], x, TALL - 23, 6, 5);
                px(g, tone[2], x, TALL - 23, 6, 1);
            }
            bull(g, 276, TALL - 23, 30, tone);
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
