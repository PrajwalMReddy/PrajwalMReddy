// How buildings look. Which columns belong to one, which of the styles it has, and what hangs on its walls.
import { ART, hash, sprite } from './pixels.js';
import { isSolid } from './tiles.js';

/** brick: face, dim, dark. wall: what stands behind the rooms: dark, middle, light. Mixed with the scenery's own colours. */
const STYLES = [
    { name: 'stone' },
    { name: 'laterite', brick: ['#a8503a', '#7e3526', '#3d1712'], wall: ['#1a0d0c', '#2a1512', '#38201a'] },
    { name: 'timber', brick: ['#a47a48', '#75522d', '#38230f'], wall: ['#171009', '#261a0f', '#332517'] },
    { name: 'sandstone', brick: ['#c0a068', '#94754a', '#4c3920'], wall: ['#1d160c', '#2d2314', '#3b2f1c'] },
    { name: 'limewash', brick: ['#c3c7bd', '#90988f', '#3f4a48'], wall: ['#0d1a1c', '#162a2d', '#20393c'] }
];
export const STYLE_COUNT = STYLES.length;

const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};

function mix(a, b, t) {
    const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    return `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** The colours of a style in a scenery ({ brick, wall }), so that a house still belongs where it stands. */
export function styleColors(style, scenery) {
    const own = STYLES[style];
    if (!own?.brick) return scenery;
    return {
        brick: own.brick.map((color, i) => mix(color, scenery.brick[i], 0.25)),
        wall: own.wall.map((color, i) => mix(color, scenery.wall[i], 0.3))
    };
}

/**
 * The buildings between two columns: for each column its style (null outside), and what hangs where
 * ('c,r' to a number). Three in a row never look alike. last: the styles of the two before.
 */
export function findHouses(ground, caves, built, from, to, offset = 0, last = []) {
    const styles = new Array(to - from).fill(null);
    const decor = new Map();
    const rows = ground.length;
    const part = (c) => {
        let thin = 0;
        let hollow = false;
        for (let r = 0; r < rows; r++) {
            const made = built[r][c - from] || ground[r][c] === 'M';
            if (made) thin++;
            if (made && caves[r + 1]?.[c - from] && !isSolid(ground[r + 1][c])) hollow = true;
        }
        return hollow || thin >= 4;
    };
    const bricks = (c) => c >= from && c < to && built.some((row) => row[c - from]);
    let before = last;
    for (let c = from; c < to; c++) {
        if (!part(c)) continue;
        let end = c;
        while (end + 1 < to && (part(end + 1) || (end + 2 < to && part(end + 2)))) end++;
        // Girders under a heap of earth are a bunker, not a house
        const has = (char) => ground.some((row) => row.slice(c, end + 1).includes(char));
        if (end - c >= 5 && !(has('M') && has('%'))) {
            const free = STYLES.map((s, i) => i).filter((i) => !before.includes(i));
            const style = free[Math.floor(hash(c + offset, 11, 4) * free.length)];
            before = [...before, style].slice(-2);
            // With the walls at its ends, though they have no room under them
            for (let k = bricks(c - 1) ? c - 1 : c; k <= (bricks(end + 1) ? end + 1 : end); k++) styles[k - from] ??= style;
            // On the back wall, a block over head height, some way apart
            const every = 4 + Math.floor(hash(c + offset, 13, 4) * 3);
            for (let r = 1; r < rows - 2; r++) {
                for (let k = c + 3; k < end - 1; k += every) {
                    const open = [-1, 0, 1].every((x) => [-1, 0, 1].every((y) => caves[r + y]?.[k + x - from] && !isSolid(ground[r + y][k + x])));
                    if (open && isSolid(ground[r + 2]?.[k])) decor.set(`${k + offset},${r}`, Math.floor(hash(k + offset, r, 6) * 3));
                }
            }
        }
        c = end;
    }
    return { styles, decor, last: before };
}

// ----- Walls and floors -----

const INK = '#0d0c12';
const N = 1, E = 2, S = 4, W = 8; // open sides, as in blocks.js

const FACES = {
    laterite(g, [face, dim, dark], open, seed) {
        // Small bricks in four courses
        for (let row = 0; row < 4; row++) {
            for (let x = row % 2 ? -4 : 0; x < ART; x += 8) {
                const from = Math.max(0, x);
                px(g, hash(x + 9, row, seed) < 0.3 ? dim : face, from, row * 4, x + 8 - from, 4);
                px(g, 'rgba(255, 255, 255, 0.14)', from, row * 4, x + 7 - from, 1);
                px(g, dark, x + 7, row * 4, 1, 4);
            }
            px(g, dark, 0, row * 4 + 3, ART, 1);
        }
    },
    timber(g, [face, dim, dark], open) {
        // Beams along a floor, posts up a wall
        const flat = !(open & (E | W));
        for (let i = 0; i < 3; i++) {
            const at = [0, 5, 11][i];
            const wide = [5, 6, 5][i];
            const box = (color, a, b, long, thick) => (flat ? px(g, color, a, b, long, thick) : px(g, color, b, a, thick, long));
            box(i === 1 ? face : dim, 0, at, ART, wide);
            box('rgba(255, 255, 255, 0.16)', 0, at, ART, 1);
            box(dark, 0, at + wide - 1, ART, 1);
            box(dark, 3 + i * 4, at + 2, 4, 1);
        }
        if (flat) px(g, '#d8c8a0', 2, 7, 1, 1);
    },
    sandstone(g, [face, dim, dark], open, seed) {
        // One big block, some with a carved band
        px(g, face, 0, 0, ART, ART);
        px(g, 'rgba(255, 255, 255, 0.22)', 0, 0, ART, 1);
        px(g, 'rgba(255, 255, 255, 0.12)', 0, 0, 1, ART);
        px(g, dark, 0, 15, ART, 1);
        px(g, dim, 0, 13, ART, 2);
        px(g, dark, 15, 0, 1, ART);
        if (seed % 2) {
            for (let i = 0; i < 4; i++) {
                px(g, dim, 7 - i, 3 + i, 2 + i * 2, 1);
                px(g, dim, 4 + i, 7 + i, 8 - i * 2, 1);
            }
            px(g, dark, 7, 6, 2, 2);
        } else {
            px(g, dim, 3, 5, 3, 1);
            px(g, dim, 9, 9, 4, 1);
        }
    },
    limewash(g, [face, dim, dark], open, seed) {
        // Smooth, with a stripe at the edge and the brick showing where it came off
        px(g, face, 0, 0, ART, ART);
        px(g, dim, 0, 12, ART, 4);
        for (let x = 0; x < ART; x += 2) if (hash(x, 4, seed) < 0.5) px(g, dim, x, 11, 2, 1);
        if (seed % 3 === 0) {
            px(g, '#8a4a38', 4, 4, 7, 4);
            px(g, dark, 4, 6, 7, 1);
            px(g, dark, 7, 4, 1, 2);
            px(g, dim, 3, 5, 1, 3);
        }
        px(g, '#2f7f86', 0, 2, ART, 2);
    }
};

/** A piece of a house. Returns false for plain stone, which blocks.js draws. */
export function drawHouseBlock(g, style, colors, open, seed) {
    const draw = FACES[STYLES[style]?.name];
    if (!draw) return false;
    draw(g, colors.brick, open, seed);
    if (open & N) px(g, 'rgba(255, 255, 255, 0.28)', 0, 0, ART, 1);
    if (open & S) px(g, INK, 0, ART - 1, ART, 1);
    if (open & W) px(g, INK, 0, 0, 1, ART);
    if (open & E) px(g, INK, ART - 1, 0, 1, ART);
    return true;
}

/** The edge of a roof, in place of grass. Drawn from the top of the block. Returns false for stone. */
export function drawRoofEdge(g, style, colors) {
    const [face, dim, dark] = colors.brick;
    const { name } = STYLES[style] || {};
    if (name === 'laterite' || name === 'timber') {
        // Round tiles, or shingles
        const [lit, shade] = name === 'laterite' ? ['#c4633f', '#8a3a24'] : [dim, dark];
        px(g, INK, 0, -3, ART, 7);
        for (let x = 0; x < ART; x += 4) {
            px(g, lit, x, -2, 3, 5);
            px(g, shade, x + 2, -2, 1, 5);
            px(g, 'rgba(255, 255, 255, 0.3)', x, -2, 2, 1);
        }
        return true;
    }
    if (name === 'sandstone') {
        // Small teeth
        px(g, INK, 0, -1, ART, 1);
        for (const x of [1, 9]) {
            px(g, INK, x - 1, -5, 7, 5);
            px(g, face, x, -4, 5, 4);
            px(g, dim, x + 3, -4, 2, 4);
        }
        return true;
    }
    if (name === 'limewash') {
        px(g, INK, 0, -2, ART, 2);
        px(g, '#2f7f86', 0, -1, ART, 2);
        return true;
    }
    return false;
}

// ----- Behind the rooms -----

/** The back wall of a style, in a tile that repeats every four blocks; null for plain stone. */
export function houseWall(style, key, colors) {
    const { name } = STYLES[style] || {};
    if (!name || name === 'stone') return null;
    const size = ART * 4;
    return sprite(`houseWall|${name}|${key}`, size, size, (g) => {
        const [dark, middle, light] = colors.wall;
        px(g, middle, 0, 0, size, size);
        if (name === 'laterite') {
            for (let r = 0; r < size / 4; r++) {
                px(g, dark, 0, r * 4 + 3, size, 1);
                for (let x = r % 2 ? 4 : 0; x < size; x += 8) {
                    px(g, dark, x, r * 4, 1, 3);
                    if (hash(x, r, 8) < 0.2) px(g, light, x + 1, r * 4, 7, 3);
                }
            }
        } else if (name === 'timber') {
            for (let x = 0; x < size; x += 8) {
                if (hash(x, 1, 8) < 0.4) px(g, light, x, 0, 8, size);
                px(g, dark, x, 0, 1, size);
                px(g, dark, x + 3, Math.floor(hash(x, 2, 8) * 50), 2, 5);
            }
            px(g, dark, 0, 6, size, 3);
        } else if (name === 'sandstone') {
            for (let r = 0; r < 4; r++) {
                for (let x = r % 2 ? -16 : 0; x < size; x += 32) {
                    px(g, light, x + 1, r * 16 + 1, 30, 1);
                    px(g, dark, x, r * 16, 1, 16);
                }
                px(g, dark, 0, r * 16, size, 1);
            }
        } else {
            for (let y = 4; y < size; y += 16) {
                for (let x = 4; x < size; x += 16) {
                    const at = x + (y % 32 > 8 ? 8 : 0);
                    px(g, light, at, y, 3, 1);
                    px(g, light, at + 1, y - 1, 1, 3);
                }
            }
        }
    });
}

/** A window, niche or cloth on the back wall: a block wide, and dim, so that it isn't taken for something to pick up. */
export const houseDecor = (style, kind, key, colors) => sprite(`decor|${style}|${kind}|${key}`, ART, ART, (g) => {
    const [dark, , light] = colors.wall;
    const [, dim, edge] = colors.brick;
    const { name } = STYLES[style] || {};
    if (kind === 2) {
        if (name === 'timber' || name === 'laterite') {
            // A shelf with pots
            px(g, edge, 1, 11, 14, 2);
            px(g, dim, 1, 11, 14, 1);
            for (const [x, w, h] of [[2, 4, 5], [7, 3, 3], [11, 3, 6]]) {
                px(g, edge, x, 11 - h, w, h);
                px(g, light, x, 11 - h, 1, h);
            }
            return;
        }
        // A hanging cloth
        const cloth = name === 'limewash' ? '#215a60' : name === 'sandstone' ? '#6b2f26' : '#3a4563';
        px(g, edge, 2, 1, 12, 1);
        px(g, cloth, 3, 2, 10, 10);
        for (let i = 0; i < 5; i++) px(g, cloth, 3 + i * 2, 12, 1, 2);
        px(g, light, 3, 4, 10, 1);
        px(g, light, 7, 6, 2, 4);
        return;
    }
    // A window: arched, square, barred or shuttered, with a lamp behind some
    const arched = name === 'sandstone' || name === 'limewash';
    const glow = kind === 1 ? '#8a6a2c' : dark;
    px(g, edge, 3, arched ? 3 : 1, 10, arched ? 12 : 14);
    if (arched) {
        px(g, edge, 4, 2, 8, 1);
        px(g, edge, 6, 1, 4, 1);
    }
    px(g, glow, 4, arched ? 4 : 2, 8, arched ? 10 : 11);
    if (arched) px(g, glow, 6, 3, 4, 1);
    if (name === 'timber') {
        px(g, edge, 7, 2, 2, 11);
        px(g, dim, 0, 1, 3, 13);
        px(g, dim, 13, 1, 3, 13);
        for (let y = 3; y < 13; y += 3) for (const x of [0, 13]) px(g, edge, x, y, 3, 1);
    } else if (name === 'laterite') {
        for (const x of [6, 9]) px(g, edge, x, 2, 1, 11);
    } else if (name === 'sandstone') {
        for (let y = 5; y < 14; y += 3) for (let x = 5; x < 12; x += 3) px(g, edge, x, y, 1, 1);
    } else {
        px(g, edge, 7, 2, 1, 12);
        px(g, edge, 4, 7, 8, 1);
    }
    px(g, dim, 2, 14, 12, 1);
});
