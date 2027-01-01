// What rises behind the roof of a building: a stepped Kadamba tower, a southern tower of storeys, a
// long vaulted roof, or one of thatch. Nothing to stand on, so it is darker than the walls.
import { dip } from './light.js';
import { ART, hash, shape, sprite } from './pixels.js';

const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const GOLD = ['#8a5f1e', '#d9a441', '#ffe08a'];

/** The pot on top of a temple, gilded. y: its foot. */
function kalasha(g, x, y) {
    px(g, GOLD[0], x - 4, y - 2, 9, 2);
    px(g, GOLD[1], x - 3, y - 6, 7, 4);
    px(g, GOLD[2], x - 2, y - 6, 2, 3);
    px(g, GOLD[1], x - 1, y - 8, 3, 2);
    px(g, GOLD[2], x, y - 12, 1, 4);
}

/** A horseshoe window, the mark of southern temples. */
function kudu(g, x, y, r, [face, dim, dark], lit) {
    if (r > 3) {
        // Large enough to be round: a thick rim that turns in at its feet, a flame on top, a lotus inside
        const cy = y - r * 0.75;
        for (let dy = Math.round(-r * 1.75); dy <= 0; dy++) {
            const wide = (radius) => Math.sqrt(Math.max(0, radius ** 2 - (y + dy - cy) ** 2));
            const out = Math.round(wide(r));
            const hole = Math.round(wide(r - 3));
            if (out) px(g, dy < -r ? lit : face, x - out, y + dy, out * 2 + 1, 1);
            if (out) px(g, lit, x - out, y + dy);
            if (hole) px(g, dark, x - hole, y + dy, hole * 2 + 1, 1);
        }
        px(g, face, x - r - 1, y - 1, 4, 2);
        px(g, face, x + r - 2, y - 1, 4, 2);
        px(g, lit, x - 1, cy - r - 2, 3, 2);
        px(g, lit, x, cy - r - 4, 1, 2);
        if (r > 5) {
            px(g, dim, x - 2, cy - 1, 5, 3);
            px(g, dim, x - 1, cy - 2, 3, 5);
            px(g, lit, x, cy, 1, 1);
        }
        return;
    }
    px(g, lit, x - r, y - r, r * 2 + 1, r + 1);
    px(g, lit, x - r + 1, y - r - 1, r * 2 - 1, 1);
    px(g, lit, x, y - r - 2);
    px(g, dark, x - r + 1, y - r, r * 2 - 1, r + 1);
    if (r > 2) px(g, face, x - 1, y - r + 1, 3, r);
}

/** Flat steps, each a slab with small teeth under it, and a band of carving up the middle. */
function kadamba(g, width, height, { brick, lit }) {
    const [face, dim, dark] = brick;
    const mid = width / 2;
    const steps = Math.floor((height - 14) / 8);
    for (let i = 0; i < steps; i++) {
        const half = (mid - 2) * (1 - i / (steps + 0.9));
        const top = height - (i + 1) * 8;
        px(g, dark, mid - half + 2, top + 5, half * 2 - 4, 3);
        for (let x = -half + 4; x < half - 4; x += 4) px(g, dim, mid + x, top + 5, 2, 2);
        px(g, face, mid - half, top + 1, half * 2, 4);
        px(g, lit, mid - half, top, half * 2, 1);
        px(g, dim, mid + half * 0.5, top + 1, half * 0.5, 4);
        px(g, dark, mid - half, top + 4, half * 2, 1);
        if (half > 9) {
            px(g, face, mid - 5, top, 10, 8);
            px(g, lit, mid - 5, top, 1, 8);
            kudu(g, mid, top + 6, 3, brick, lit);
        }
    }
    kalasha(g, mid, height - steps * 8);
}

/** Storeys with half pillars and niches, an eave over each, a row of little shrines on that, and a top with eight sides. */
function vimana(g, width, height, { brick, lit, kind }) {
    const [face, dim, dark] = brick;
    const mid = Math.round(width / 2);
    const storeys = height > 84 ? 3 : 2;
    const eight = kind === 'rock'; // as at Ellora; in Karnataka the top is square
    let top = height;
    for (let i = 0; i < storeys; i++) {
        const half = Math.round((mid - 4) * (1 - i * 0.24));
        px(g, dim, mid - half, top - 11, half * 2, 11);
        for (let x = -half; x < half - 2; x += 8) {
            px(g, face, mid + x, top - 11, 3, 11);
            px(g, lit, mid + x, top - 11, 1, 11);
            px(g, dark, mid + x + 4, top - 8, 3, 8);
        }
        px(g, dark, mid - 5, top - 10, 10, 10);
        px(g, face, mid - 2, top - 8, 4, 8);
        top -= 11;
        // The eave, round like a bent leaf
        px(g, dark, mid - half - 3, top, half * 2 + 6, 1);
        px(g, face, mid - half - 3, top - 3, half * 2 + 6, 3);
        px(g, lit, mid - half - 2, top - 4, half * 2 + 4, 1);
        for (let x = -half + 5; x < half - 2; x += 12) kudu(g, mid + x, top - 1, 2, brick, lit);
        top -= 4;
        const next = Math.round(half * 0.76);
        px(g, dark, mid - next, top - 7, next * 2, 7);
        // Little shrines: square ones at the corners, a long one in the middle
        for (const x of [-half, -Math.round(half * 0.55), Math.round(half * 0.55) - 7, half - 7]) {
            px(g, face, mid + x, top - 5, 7, 5);
            px(g, lit, mid + x, top - 5, 1, 5);
            px(g, dark, mid + x + 3, top - 3, 1, 3);
            px(g, lit, mid + x + 1, top - 7, 5, 2);
            px(g, face, mid + x + 3, top - 8);
        }
        px(g, face, mid - 8, top - 6, 16, 6);
        px(g, lit, mid - 7, top - 8, 14, 2);
        kudu(g, mid, top - 2, 3, brick, lit);
        top -= 6;
    }
    // The neck and the top
    const r = Math.round(mid * (eight ? 0.4 : 0.44));
    px(g, dark, mid - r + 4, top - 6, r * 2 - 8, 6);
    px(g, face, mid - 2, top - 6, 4, 6);
    top -= 6;
    const tall = Math.round(r * 0.9);
    if (!eight) {
        // Four sides, each a wide curve that turns out at its foot
        for (let y = 0; y < tall; y++) {
            const t = y / tall;
            const wide = y < 3 ? r + 3 - y : Math.round(r * Math.sqrt(1 - t ** 2.6 * 0.9));
            px(g, face, mid - wide, top - y - 1, wide * 2, 1);
            px(g, lit, mid - wide, top - y - 1, y < 2 ? wide * 2 : 2, 1);
            px(g, dim, mid + wide - Math.round(r * 0.3), top - y - 1, Math.round(r * 0.3), 1);
        }
        kudu(g, mid, top - 2, Math.max(4, Math.round(r * 0.45)), brick, lit);
        kalasha(g, mid, top - tall);
        return;
    }
    shape(g, face, [[mid - r - 2, top], [mid - r + 2, top - 4], [mid - r + 2, top - tall * 0.6], [mid - 4, top - tall], [mid + 4, top - tall], [mid + r - 2, top - tall * 0.6], [mid + r - 2, top - 4], [mid + r + 2, top]]);
    shape(g, dim, [[mid + r * 0.4, top], [mid + r * 0.3, top - tall * 0.9], [mid + r - 2, top - tall * 0.6], [mid + r - 2, top - 4], [mid + r + 2, top]]);
    px(g, lit, mid - r - 2, top - 1, r * 2, 1);
    kudu(g, mid, top - 2, Math.max(3, Math.round(r * 0.35)), brick, lit);
    kalasha(g, mid, top - tall);
}

/** A hall of pillars under a long roof, round like the cover of a cart: horseshoe gables at its ends, pots along its ridge. */
function shala(g, width, height, { brick, lit, paint }) {
    const [face, dim, dark] = brick;
    const mid = width / 2;
    const half = mid - 6;
    const hall = Math.round(height * 0.26);
    // Pillars with brackets, and dark between them
    px(g, dark, mid - half, height - hall, half * 2, hall);
    for (let x = -half; x <= half - 4; x += (half * 2 - 4) / Math.round(half / 7)) {
        px(g, face, mid + x, height - hall, 4, hall);
        px(g, lit, mid + x, height - hall, 1, hall);
        px(g, face, mid + x - 2, height - hall, 8, 2);
        px(g, dim, mid + x, height - hall * 0.45, 4, 1);
    }
    px(g, face, mid - half, height - 4, half * 2, 4);
    px(g, lit, mid - half, height - 4, half * 2, 1);
    // The eave, with small horseshoe windows
    const eave = height - hall;
    px(g, dark, mid - half - 5, eave, half * 2 + 10, 1);
    px(g, face, mid - half - 5, eave - 4, half * 2 + 10, 4);
    px(g, lit, mid - half - 4, eave - 5, half * 2 + 8, 1);
    for (let x = -half + 6; x <= half - 5; x += 14) kudu(g, mid + x, eave - 1, 2, brick, lit);
    px(g, paint, mid - half + 3, eave - 8, half * 2 - 6, 3);
    // The vault: straight up at its foot, round at the top
    const foot = eave - 8;
    const tall = Math.round(height * 0.38);
    const long = half - 5;
    for (let y = 0; y < tall; y++) {
        const t = 1 - y / tall; // 1 at the ridge
        const wide = long - Math.round(13 * (1 - Math.sqrt(1 - t * t * 0.96)));
        px(g, t > 0.82 ? '#d9764e' : t > 0.4 ? '#b5532f' : '#8a3a24', mid - wide, foot - tall + y, wide * 2, 1);
    }
    for (let x = -long + 12; x < long - 10; x += 8) {
        px(g, '#6d2c1c', mid + x, foot - tall + 2, 1, tall - 2);
        px(g, '#d9764e', mid + x + 1, foot - tall + 2, 1, tall * 0.6);
    }
    px(g, lit, mid - long, foot - 1, long * 2, 1);
    const gable = Math.round(tall * 0.36);
    for (const x of [-long + gable - 2, long - gable + 1]) kudu(g, mid + x, foot - 2, gable, brick, lit);
    kudu(g, mid, foot - 2, Math.round(tall * 0.55), brick, lit);
    px(g, GOLD[1], mid - long + 13, foot - tall - 1, long * 2 - 26, 2);
    const pots = long > 50 ? 5 : 3;
    for (let i = 0; i < pots; i++) kalasha(g, Math.round(mid + (i / (pots - 1) - 0.5) * (long * 2 - 36)), foot - tall - 1);
}

/** A steep roof of straw, tied along its ridge. */
function thatch(g, width, height) {
    const mid = width / 2;
    const high = height - 8;
    for (let y = 0; y < high; y++) {
        const wide = (mid - 1) * (0.28 + 0.72 * (y / high));
        for (let x = -wide; x < wide; x += 2) {
            const n = hash(Math.floor(x / 2), y >> 2, 3);
            px(g, n < 0.25 ? '#7a5a24' : n < 0.7 ? '#a88038' : '#c9a050', mid + x, 8 + y, 2, 1);
        }
        if (y % 11 === 10) px(g, '#6a4c1c', mid - wide, 8 + y, wide * 2, 1);
    }
    px(g, '#6a4c1c', mid - mid * 0.3, 6, mid * 0.6, 4);
    for (let x = -mid * 0.28; x < mid * 0.28; x += 5) px(g, '#dcb868', mid + x, 5, 3, 6);
}

const KINDS = {
    laterite: [kadamba, 0.72, 0.8],
    carved: [vimana, 0.66, 1],
    rock: [vimana, 0.72, 0.95],
    palace: [shala, 0.86, 0.5],
    timber: [shala, 0.7, 0.56],
    mud: [thatch, 1, 0.42]
};

/** tower: { c, r, wide, style }: its middle column, the row of the roof it stands on, and how many blocks of roof there are. */
export function drawTower(g, tower, look, hour) {
    const [draw, part, tall] = KINDS[look.kind];
    // A roof of straw covers the whole house, a tower only the shrine
    const straw = draw === thatch;
    const width = Math.round((Math.min(tower.wide, straw ? 40 : 11) * ART * part) / 2) * 2;
    const height = Math.round(Math.max(44, Math.min(width * tall, straw ? 62 : 200)));
    const picture = sprite(`tower|${tower.style}|${width}|${hour}`, width + 12, height + 14, (to, canvas) => {
        to.translate(6, 14);
        draw(to, width, height, look);
        to.setTransform(1, 0, 0, 1, 0, 0);
        dip(to, canvas, hour);
        // A step back from what can be stood on
        to.globalCompositeOperation = 'source-atop';
        px(to, 'rgba(20, 14, 34, 0.34)', 0, 0, canvas.width, canvas.height);
    });
    g.drawImage(picture, Math.round(tower.c * ART - width / 2) - 6, tower.r * ART - height - 14);
}
