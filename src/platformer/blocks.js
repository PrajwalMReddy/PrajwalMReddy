// What the world is made of, drawn: dark ground with rough edges and hanging grass, carved stone,
// loose earth, chests, oil pots, blocks of black stone, and the wall behind that shows where ground was dug away.
import { chipsOf, drawHouseBlock, drawRoofEdge, houseDecor, houseWall, isLamp, relief, wallOf } from './houses.js';
import { dip, isDark, LANDS, lit } from './light.js';
import { ART, ball, glow, hash, sprite } from './pixels.js';
import { GATES, isSolid } from './tiles.js';

const MARGIN = 6; // grass and rough edges reach out of the block
const INK = '#0d0c12';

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

const CHEST = { light: '#c8955c', face: '#96633a', dim: '#6c4426', dark: '#33200f' };

/** A wooden chest with brass bands. */
function drawChest(g) {
    px(g, CHEST.dark, 0, 0, 16, 16);
    px(g, CHEST.face, 1, 1, 14, 14);
    px(g, CHEST.light, 1, 1, 14, 1);
    px(g, CHEST.dark, 1, 5, 14, 1);
    px(g, CHEST.dim, 1, 9, 14, 1);
    px(g, CHEST.dim, 1, 13, 14, 2);
    for (const x of [2, 12]) {
        px(g, '#8a5f1e', x, 1, 2, 14);
        px(g, '#e0b455', x, 1, 1, 14);
        for (const y of [3, 8, 12]) px(g, '#fff0b0', x, y);
    }
    px(g, CHEST.dark, 6, 4, 4, 5);
    px(g, '#e0b455', 7, 4, 2, 4);
    px(g, CHEST.dark, 7, 6, 1, 1);
}

/** A clay pot full of lamp oil, with a mark of fire on it. */
function drawPot(g, burning) {
    const [face, dim, shine] = burning ? ['#ffe9a0', '#ffb22e', '#ffffff'] : ['#c4502c', '#862d18', '#f08a5c'];
    px(g, INK, 4, 0, 8, 4);
    px(g, shine, 5, 1, 6, 1);
    px(g, dim, 5, 2, 6, 2);
    ball(g, INK, 8, 9, 7.4);
    ball(g, dim, 8, 9, 6.4);
    ball(g, face, 7, 8.6, 5.4);
    px(g, shine, 3, 6, 1, 4);
    px(g, shine, 4, 5, 2, 1);
    px(g, '#f4e3c0', 2, 12, 12, 1);
    px(g, INK, 4, 15, 8, 1);
    // The flame
    px(g, INK, 6, 5, 4, 6);
    px(g, '#ffd23c', 7, 6, 2, 4);
    px(g, '#ffd23c', 6, 8, 4, 2);
    px(g, '#ffffff', 7, 8, 1, 2);
}

/** Black stone, polished and clamped: nothing breaks it. */
function drawBlackStone(g) {
    px(g, INK, 0, 0, 16, 16);
    px(g, '#3b4038', 1, 1, 14, 14);
    px(g, '#9aa18e', 0, 0, 16, 1);
    px(g, '#666d5c', 1, 1, 14, 1);
    px(g, '#1c1f1a', 1, 14, 14, 1);
    px(g, '#292d27', 2, 2, 12, 12);
    relief(g, 'lotus', { light: '#8f967f', dim: '#5c6352', dark: '#191c17' }, 2, 2);
    // Bronze at the corners
    for (const x of [1, 13]) for (const y of [1, 13]) {
        px(g, '#9a6c2a', x, y, 2, 2);
        px(g, '#e0b455', x, y);
    }
}

/** One block, with room round it for what sticks out. open: its open sides. look: { hour, place, style }. */
function blockSprite(char, { hour, place, style }, open, seed, built, turf) {
    const land = LANDS[place];
    const own = built && char === '#' ? style ?? land.style : null;
    return sprite(`block|${char}|${hour}|${place}|${open}|${seed}|${built}|${turf}|${own}`, ART + MARGIN * 2, ART + MARGIN * 2, (g, canvas) => {
        g.translate(MARGIN, MARGIN);
        if (char === 'X') drawChest(g);
        else if (char === 'O') drawPot(g, built);
        else if (char === 'M') drawBlackStone(g);
        else if (char === '%') drawMass(g, SOIL, open, seed);
        else if (own === null) drawMass(g, land, open, seed);
        else drawHouseBlock(g, own, open, seed);
        if (turf) {
            if (own === null) drawGrass(g, land.grass, open, seed, char === '%');
            else drawRoofEdge(g, own, open);
        }
        // What can be used keeps more of its own colour
        dip(g, canvas, hour, char === 'X' || char === 'M' ? 0.55 : char === 'O' ? 0.3 : 1);
    });
}

export function drawBlock(g, char, x, y, { hour, place, open = ALL_OPEN, seed = 0, built = false, turf = false, style = null }) {
    g.drawImage(blockSprite(char, { hour, place, style }, open, seed, built, turf), x - MARGIN, y - MARGIN);
}

/** Dark cobbles, in a tile that repeats every four blocks. */
const backWall = (place) => sprite(`wall|${place}`, ART * 4, ART * 4, (g) => {
    const [gap, stone, light] = LANDS[place].wall;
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
export function drawGround(g, { ground, caves, built, houses, hour, place, damage, isLit, c0, c1, r0, r1, rows, columns: width }) {
    const styleOf = (c) => houses?.styles[c] ?? null;
    const landOf = (c) => houses?.lands[Math.max(0, Math.min(width - 1, c))] ?? place;
    const wallAt = (c) => (styleOf(c) === null ? LANDS[landOf(c)].wall : wallOf(styleOf(c)));
    const lamps = [];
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
            const [gap, stone] = wallAt(c);
            g.drawImage(style === null ? backWall(landOf(c)) : houseWall(style), (c % 4) * ART, (r % 4) * ART, ART, ART, c * ART, r * ART, ART, ART);
            if (isSolid(at(c, r))) continue;
            const decor = houses?.decor.get(`${c},${r}`);
            if (decor !== undefined && style !== null) {
                g.drawImage(houseDecor(style, decor), c * ART, r * ART);
                if (isLamp(decor)) lamps.push([c * ART + 8, r * ART + 8]);
            }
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
                drawBlock(g, char, x, y, { hour, place, built: char === 'O' && isLit(c, r) });
                continue;
            }
            let open = 0;
            for (const [dx, dy, bit] of AROUND) if (!joined(at(c + dx, r + dy))) open |= bit;
            // Its rough edges show the back wall of a cave, not the sky
            for (const [dx, dy] of AROUND.slice(0, 4)) {
                if (!caves[r + dy]?.[c + dx]) continue;
                px(g, wallAt(c)[0], dx > 0 ? x + ART - 2 : x, dy > 0 ? y + ART - 2 : y, dx ? 2 : ART, dy ? 2 : ART);
            }
            const above = at(c, r - 1);
            const turf = Boolean(open & N) && !isSolid(above) && !caves[r - 1]?.[c];
            // Where two lands meet, the soil of one runs into the other
            drawBlock(g, char, x, y, { hour, place: landOf(c + Math.round((hash(c, r, 17) - 0.5) * 6)), open, seed, built: char === '#' && Boolean(built[r]?.[c]), turf, style: styleOf(c) });
            if (inside && damage.has(`${c},${r}`)) g.drawImage(cracks(1), x, y);
        }
    }
    // Lamps on the walls light what is round them, most of all in the dark
    for (const [x, y] of lamps) glow(g, '255, 180, 80', x, y, isDark(hour) ? 46 : 30, isDark(hour) ? 0.5 : 0.3);
}

/** The chips a block flies into. */
export function chipColors(char, { hour, place }) {
    const land = LANDS[place];
    if (char === 'X') return [CHEST.light, CHEST.face, CHEST.dim];
    if (char === 'O') return ['#c4502c', '#f08a5c', '#862d18'];
    return (char === '%' ? [SOIL.light, SOIL.mid, SOIL.core] : [land.light, land.mid, chipsOf(land.style)[0]]).map((color) => lit(color, hour));
}

/** A pit with no bottom: it only gets darker. */
export function drawPit(g, x, y, height) {
    for (let i = 0; i < height; i += 4) {
        const t = i / Math.max(1, height);
        px(g, `rgba(8, 5, 10, ${Math.min(0.9, 0.35 + t * 0.6).toFixed(2)})`, x, y + i, ART, 4);
    }
}

