// What the world is made of, drawn: dark ground with rough edges and hanging grass, brickwork,
// loose earth, crates, barrels, girders, and the wall behind that shows where ground was dug away.
import { ART, hash, shape, sprite } from './pixels.js';
import { drawHouseBlock, drawRoofEdge, houseDecor, houseWall, styleColors } from './houses.js';
import { GATES, isSolid } from './tiles.js';

const MARGIN = 6; // grass and rough edges reach out of the block
const INK = '#0d0c12';

/** core: deep inside. mid, light: the rough rim. grass: dark, middle, bright. wall: what stands behind. */
export const EARTH = {
    meadow: { core: '#1d2824', mid: '#34423a', light: '#5d6b58', grass: ['#3d6b2c', '#5fa03c', '#96d05a'], brick: ['#6a6f74', '#4c5157', '#2b2f35'], wall: ['#0d1417', '#151f22', '#1c292b'] },
    dusk: { core: '#2b1f2b', mid: '#4a3541', light: '#7a5a58', grass: ['#8a4a22', '#c9752f', '#f2ad55'], brick: ['#806a6c', '#5d4a50', '#372a33'], wall: ['#160e18', '#211523', '#2d1d2d'] },
    night: { core: '#1a2036', mid: '#2e3857', light: '#55648a', grass: ['#2b4a8a', '#4672c4', '#84aef0'], brick: ['#626d8c', '#464f6d', '#272d45'], wall: ['#0a0d1b', '#111629', '#192039'] },
    cavern: { core: '#231c33', mid: '#3c3152', light: '#68588a', grass: ['#5c3a8a', '#8a58c4', '#c093ee'], brick: ['#6f6688', '#4f4867', '#2d2840'], wall: ['#0e0a17', '#171124', '#211932'] },
    snow: { core: '#26323f', mid: '#445566', light: '#7a90a3', grass: ['#9db8cc', '#d3e4ef', '#ffffff'], brick: ['#77838f', '#566270', '#303a47'], wall: ['#101820', '#19242f', '#243240'] },
    ember: { core: '#2a1c19', mid: '#4b322b', light: '#7d5644', grass: ['#8a2a10', '#d65218', '#ffa03c'], brick: ['#75635c', '#544641', '#302725'], wall: ['#130a09', '#1f110e', '#2c1915'] }
};
const SOIL = { core: '#5a3b22', mid: '#744f2e', light: '#a07645' };

const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};

// Sides open to the air, as bits
const N = 1, E = 2, S = 4, W = 8, NE = 16, SE = 32, SW = 64, NW = 128;
const AROUND = [[0, -1, N], [1, 0, E], [0, 1, S], [-1, 0, W], [1, -1, NE], [1, 1, SE], [-1, 1, SW], [-1, -1, NW]];
const ALL_OPEN = 255;

/** How far a dot is from the nearest open side. */
function depth(x, y, open) {
    const last = ART - 1;
    let d = 99;
    if (open & N) d = Math.min(d, y);
    if (open & S) d = Math.min(d, last - y);
    if (open & W) d = Math.min(d, x);
    if (open & E) d = Math.min(d, last - x);
    if (open & NE) d = Math.min(d, Math.max(last - x, y));
    if (open & SE) d = Math.min(d, Math.max(last - x, last - y));
    if (open & SW) d = Math.min(d, Math.max(x, last - y));
    if (open & NW) d = Math.min(d, Math.max(x, y));
    return d;
}

function drawMass(g, colors, open, seed) {
    for (let y = 0; y < ART; y++) {
        for (let x = 0; x < ART; x++) {
            const d = depth(x, y, open);
            // Bites out of the edge, but not out of the ground underfoot
            const side = Math.min(open & W ? x : 9, open & E ? ART - 1 - x : 9, open & S ? ART - 1 - y : 9);
            if (side === 0 && hash(x >> 1, y >> 1, seed + 7) < 0.4) continue;
            const clump = hash(x >> 1, y >> 1, seed);
            const deep = d + clump * 3;
            let color = colors.core;
            if (deep < 7) {
                const stone = hash((x + (y >> 1)) >> 1, y >> 1, seed + 3);
                color = stone < 0.4 ? colors.light : stone < 0.78 ? colors.mid : colors.core;
                if (d === 0 && color === colors.core) color = colors.mid;
            }
            px(g, color, x, y);
        }
    }
    // A pebble here and there
    if (hash(seed, 31) < 0.55) {
        const x = 4 + Math.floor(hash(seed, 32) * 7);
        const y = 5 + Math.floor(hash(seed, 33) * 6);
        px(g, colors.mid, x, y, 3, 2);
        px(g, colors.light, x, y, 2, 1);
        if (seed % 2) px(g, colors.mid, x - 3, y + 3, 2, 1);
    }
}

function drawBricks(g, colors, open, seed) {
    const [face, dim, dark] = colors.brick;
    px(g, dim, 0, 0, ART, ART);
    for (let row = 0; row < 2; row++) {
        const y = row * 8;
        const cut = ((seed + row) % 2) * 6 + 5;
        for (const [x, w] of [[0, cut], [cut, ART - cut]]) {
            const worn = hash(x, row, seed) < 0.3;
            px(g, worn ? dim : face, x, y, w, 8);
            px(g, 'rgba(255, 255, 255, 0.16)', x + 1, y, w - 2, 1);
            px(g, dark, x + w - 1, y, 1, 8);
            px(g, dark, x, y + 7, w, 1);
            if (hash(x, row, seed + 5) < 0.55) px(g, dark, x + 2 + Math.floor(hash(x, row, seed + 1) * (w - 5)), y + 3, 2, 1);
            if (hash(x, row, seed + 9) < 0.4) px(g, dim, x + 2, y + 5, Math.max(1, w - 5), 1);
        }
    }
    if (open & N) px(g, 'rgba(255, 255, 255, 0.28)', 0, 0, ART, 1);
    if (open & S) px(g, INK, 0, ART - 1, ART, 1);
    if (open & W) px(g, INK, 0, 0, 1, ART);
    if (open & E) px(g, INK, ART - 1, 0, 1, ART);
}

function drawGrass(g, [dark, middle, bright], open, seed, thin) {
    for (let x = 0; x < ART; x++) {
        const tuft = hash(x >> 1, 1, seed);
        if (thin && tuft < 0.45) continue;
        const up = Math.floor(hash(x, 2, seed) * (thin ? 2 : 3));
        let down = 2 + Math.floor(tuft * (thin ? 3 : 5));
        // Creepers hang over an edge
        if (((open & W) && x < 2) || ((open & E) && x > 13)) down += 3 + Math.floor(hash(x >> 1, 3, seed) * 6);
        px(g, dark, x, 0, 1, down);
        px(g, middle, x, -up, 1, up + Math.max(1, down - 2));
        px(g, bright, x, -up, 1, 1);
        if (hash(x, 4, seed) < 0.4) px(g, bright, x, 1);
    }
}

const CRATE = { light: '#b88a5a', face: '#8c6138', dim: '#694526', dark: '#33200f' };

function drawCrate(g) {
    px(g, CRATE.dark, 0, 0, 16, 16);
    px(g, CRATE.face, 1, 1, 14, 14);
    px(g, CRATE.light, 1, 1, 14, 1);
    px(g, CRATE.dark, 3, 4, 10, 8);
    for (let y = 5; y < 11; y += 3) px(g, CRATE.dim, 4, y, 8, 2);
    px(g, CRATE.dim, 1, 14, 14, 1);
    px(g, CRATE.dim, 3, 1, 1, 14);
    px(g, CRATE.dim, 12, 1, 1, 14);
    for (const x of [1, 14]) for (const y of [2, 13]) px(g, '#e0c08a', x, y);
}

function drawBarrel(g, lit) {
    const [face, dim, shine] = lit ? ['#ffe9a0', '#ffb22e', '#ffffff'] : ['#c4241c', '#8a1512', '#f0604a'];
    px(g, INK, 2, 0, 12, 16);
    px(g, face, 3, 1, 10, 14);
    px(g, dim, 10, 1, 3, 14);
    px(g, shine, 4, 1, 1, 14);
    for (const y of [4, 11]) {
        px(g, INK, 2, y, 12, 1);
        px(g, shine, 3, y - 1, 9, 1);
    }
    shape(g, '#ffd23c', [[8, 5], [10.5, 8], [10, 10], [6, 10], [5.5, 8]]);
    px(g, INK, 7, 8, 2, 2);
}

function drawGirder(g) {
    px(g, INK, 0, 0, 16, 16);
    px(g, '#4a525c', 0, 1, 16, 14);
    px(g, '#20242b', 1, 4, 14, 8);
    for (let i = 0; i < 8; i++) {
        px(g, '#7b8591', 1 + i * 2, 4 + i, 2, 1);
        px(g, '#5f6873', 13 - i * 2, 4 + i, 2, 1);
    }
    px(g, '#9aa5b1', 0, 1, 16, 1);
    px(g, '#7b8591', 0, 2, 16, 1);
    px(g, '#7b8591', 0, 12, 16, 1);
    for (const x of [2, 7, 12]) {
        px(g, '#cfd8e0', x, 2);
        px(g, '#cfd8e0', x, 13);
    }
}

/** One block, with room round it for what sticks out. open: its open sides. */
function blockSprite(char, scenery, open, seed, built, turf, style) {
    const colors = EARTH[scenery] || EARTH.meadow;
    const own = built && char === '#' && style ? styleColors(style, colors) : null; // a house of its own style
    return sprite(`block|${char}|${scenery}|${open}|${seed}|${built}|${turf}|${own ? style : ''}`, ART + MARGIN * 2, ART + MARGIN * 2, (g) => {
        g.translate(MARGIN, MARGIN);
        if (char === 'X') drawCrate(g);
        else if (char === 'O') drawBarrel(g, built);
        else if (char === 'M') drawGirder(g);
        else if (char === '%') drawMass(g, SOIL, open, seed);
        else if (!built) drawMass(g, colors, open, seed);
        else if (!own || !drawHouseBlock(g, style, own, open, seed)) drawBricks(g, colors, open, seed);
        if (turf && !(own && drawRoofEdge(g, style, own))) drawGrass(g, colors.grass, open, seed, built || char === '%');
    });
}

export function drawBlock(g, char, x, y, { scenery, open = ALL_OPEN, seed = 0, built = false, turf = false, style = null }) {
    g.drawImage(blockSprite(char, scenery, open, seed, built, turf, style), x - MARGIN, y - MARGIN);
}

/** Dark cobbles, in a tile that repeats every four blocks. */
const backWall = (scenery) => sprite(`wall|${scenery}`, ART * 4, ART * 4, (g) => {
    const [gap, stone, light] = (EARTH[scenery] || EARTH.meadow).wall;
    const size = ART * 4;
    const cell = 8;
    const n = size / cell;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let near = 99, next = 99, up = 0;
            for (let i = -1; i <= 1; i++) {
                for (let j = -1; j <= 1; j++) {
                    const c = Math.floor(x / cell) + i;
                    const r = Math.floor(y / cell) + j;
                    const [cw, rw] = [(c + n) % n, (r + n) % n];
                    const dx = (c + 0.2 + hash(cw, rw, 1) * 0.6) * cell - x;
                    const dy = (r + 0.2 + hash(cw, rw, 2) * 0.6) * cell - y;
                    const d = Math.hypot(dx, dy);
                    if (d < near) { next = near; near = d; up = dy; } else if (d < next) next = d;
                }
            }
            px(g, next - near < 1.3 ? gap : up > 1.6 ? light : stone, x, y);
        }
    }
});

const cracks = (level) => sprite(`cracks|${level}`, ART, ART, (g) => {
    const lines = [[[1, 3], [6, 7], [5, 14]], [[6, 7], [11, 5], [14, 1]], [[6, 7], [12, 11], [15, 12]]];
    for (const line of lines) {
        for (let i = 0; i + 1 < line.length; i++) {
            const [[x1, y1], [x2, y2]] = [line[i], line[i + 1]];
            const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
            for (let k = 0; k <= steps; k++) {
                const x = Math.round(x1 + ((x2 - x1) * k) / steps);
                const y = Math.round(y1 + ((y2 - y1) * k) / steps);
                px(g, '#050507', x, y, k % 3 === 0 ? 2 : 1, 1);
                px(g, 'rgba(255, 255, 255, 0.28)', x, y + 1);
            }
        }
    }
});

const joined = (char) => char === '#' || char === '%';

/** The part of the ground that is on screen: columns c0 to c1, rows r0 to r1. */
export function drawGround(g, { ground, caves, built, houses, scenery, damage, isLit, c0, c1, r0, r1, rows, columns: width }) {
    const colors = EARTH[scenery] || EARTH.meadow;
    const cobbles = backWall(scenery);
    const styleOf = (c) => houses?.styles[c] ?? null;
    const wallOf = (c) => (styleOf(c) ? styleColors(styleOf(c), colors) : colors).wall;
    const at = (c, r) => {
        // Past the edges of the world, the ground goes on
        if (r >= rows) return ground[rows - 1]?.[Math.max(0, Math.min(width - 1, c))];
        if (c < 0) return ground[r]?.[0];
        if (c >= width) return ground[r]?.[width - 1];
        return ground[r]?.[c];
    };
    for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
            if (!caves[r]?.[c] || at(c, r) === '#') continue;
            const style = styleOf(c);
            const own = style ? styleColors(style, colors) : colors;
            const [gap, stone] = own.wall;
            g.drawImage(houseWall(style, scenery, own) || cobbles, (c % 4) * ART, (r % 4) * ART, ART, ART, c * ART, r * ART, ART, ART);
            if (isSolid(at(c, r))) continue;
            const decor = houses?.decor.get(`${c},${r}`);
            if (decor !== undefined) g.drawImage(houseDecor(style, decor, scenery, own), c * ART, r * ART);
            // Its edge against the sky is rough too
            const sky = (x, y) => y < rows && !caves[y]?.[x] && !isSolid(at(x, y));
            for (let i = 0; i < 4; i++) {
                const bit = 1 + Math.floor(hash(c * 4 + i, r, 21) * 3);
                const color = i % 2 ? stone : gap;
                if (sky(c, r - 1)) px(g, color, c * ART + i * 4, r * ART - bit, 4, bit);
                if (sky(c - 1, r)) px(g, color, c * ART - bit, r * ART + i * 4, bit, 4);
                if (sky(c + 1, r)) px(g, color, (c + 1) * ART, r * ART + i * 4, bit, 4);
            }
        }
    }
    const ends = Math.max(r1, rows);
    for (let r = r0; r < Math.min(r1, ends); r++) {
        for (let c = c0; c < c1; c++) {
            const char = at(c, r);
            if (!isSolid(char) || GATES[char]) continue;
            const inside = r < rows && c >= 0 && c < width;
            const seed = Math.floor(hash(c, r, 5) * 8);
            const x = c * ART;
            const y = r * ART;
            if (!joined(char)) {
                drawBlock(g, char, x, y, { scenery, built: char === 'O' && isLit(c, r) });
                continue;
            }
            let open = 0;
            for (const [dx, dy, bit] of AROUND) if (!joined(at(c + dx, r + dy))) open |= bit;
            // Its rough edges show the back wall of a cave, not the sky
            for (const [dx, dy] of AROUND.slice(0, 4)) {
                if (!caves[r + dy]?.[c + dx]) continue;
                px(g, wallOf(c)[0], dx > 0 ? x + ART - 2 : x, dy > 0 ? y + ART - 2 : y, dx ? 2 : ART, dy ? 2 : ART);
            }
            const above = at(c, r - 1);
            const turf = Boolean(open & N) && !isSolid(above) && !caves[r - 1]?.[c];
            drawBlock(g, char, x, y, { scenery, open, seed, built: char === '#' && Boolean(built[r]?.[c]), turf, style: styleOf(c) });
            if (inside && damage.has(`${c},${r}`)) g.drawImage(cracks(1), x, y);
        }
    }
}

/** The chips a block flies into. */
export function chipColors(char, scenery) {
    const colors = EARTH[scenery] || EARTH.meadow;
    if (char === 'X') return [CRATE.light, CRATE.face, CRATE.dim];
    if (char === '%') return [SOIL.light, SOIL.mid, SOIL.core];
    if (char === 'O') return ['#c4241c', '#f0604a', '#4a525c'];
    return [colors.light, colors.mid, colors.brick[0]];
}

/** A pit with no bottom: it only gets darker. */
export function drawPit(g, x, y, height) {
    for (let i = 0; i < height; i += 4) {
        const t = i / Math.max(1, height);
        px(g, `rgba(8, 5, 10, ${Math.min(0.9, 0.35 + t * 0.6).toFixed(2)})`, x, y + i, ART, 4);
    }
}

