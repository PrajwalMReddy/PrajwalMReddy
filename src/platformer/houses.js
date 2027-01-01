// How buildings look. Which columns belong to one, which of the styles it has, and what hangs on its walls.
// They are of their time and place: laterite and schist in the Kadamba country, mud and thatch in the
// villages, halls cut into basalt at Ellora, limestone, teak and red sandstone at Manyakheta.
import { carveShri } from './letters.js';
import { mix } from './light.js';
import { ART, ball, hash, sprite } from './pixels.js';
import { isSolid } from './tiles.js';

/** brick: face, dim, dark. wall: what stands behind the rooms: dark, middle, light. lit: the brightest edge. paint: of its bands. */
const STYLES = [
    { kind: 'laterite', brick: ['#b4603e', '#8a4229', '#45201a'], lit: '#d98a5c', wall: ['#1a0d0c', '#2a1613', '#40241c'], paint: '#8fa08a' },
    { kind: 'carved', brick: ['#c9805c', '#995641', '#4e2821'], lit: '#eeb08a', wall: ['#1e100d', '#321b16', '#4e2c23'], paint: '#a8452c' },
    { kind: 'rock', brick: ['#7f7780', '#5b545f', '#2c2832'], lit: '#aaa0a2', wall: ['#111018', '#1d1a24', '#302c38'], paint: '#9a5a3a' },
    { kind: 'mud', brick: ['#bd8450', '#93602f', '#4a2e18'], lit: '#dcab74', wall: ['#1a1009', '#2b1c10', '#40291a'], paint: '#f0e4c8' },
    { kind: 'palace', brick: ['#dacfb2', '#ab9d7e', '#57493a'], lit: '#f6efd8', wall: ['#2a100f', '#421916', '#64291f'], paint: '#a63a26' },
    { kind: 'carved', brick: ['#87998a', '#62746a', '#2f3b38'], lit: '#b4c6b0', wall: ['#0f1716', '#1a2623', '#2b3b36'], paint: '#c08a3c' },
    { kind: 'mud', brick: ['#d9ccb0', '#a8987a', '#57482f'], lit: '#f4ead0', wall: ['#1c130d', '#2e2117', '#463324'], paint: '#a8452c' },
    { kind: 'timber', brick: ['#9c6238', '#6f4023', '#331a0e'], lit: '#c98a50', wall: ['#190d08', '#2a1710', '#432618'], paint: '#d9a441' },
    { kind: 'rock', brick: ['#a07a62', '#765643', '#372620'], lit: '#cba184', wall: ['#1a1014', '#2e1a1c', '#4a2a26'], paint: '#d8c49a' },
    { kind: 'laterite', brick: ['#a89070', '#7b674e', '#3d3024'], lit: '#d0b890', wall: ['#17110c', '#261d15', '#3b2f22'], paint: '#8fa08a' }
];
const STYLES_OF = { kadamba: [0, 5, 9], village: [3, 6, 1], ellora: [2, 8], manyakheta: [4, 7, 1] };
const DECOR_KINDS = 8;

const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};

/**
 * The buildings between two columns: for each column its style (null outside), and what hangs where
 * ('c,r' to a number), and the land of each column. Three in a row never look alike, where the place
 * has that many styles. last: the styles of the two before.
 */
export function findHouses(ground, caves, built, from, to, place, offset = 0, last = []) {
    const styles = new Array(to - from).fill(null);
    const decor = new Map();
    const towers = [];
    const pool = STYLES_OF[place];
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
            const fresh = pool.filter((i) => !before.includes(i));
            const free = fresh.length ? fresh : pool.filter((i) => pool.length < 2 || i !== before[before.length - 1]);
            const style = free[Math.floor(hash(c + offset, 11, 4) * free.length)];
            before = [...before, style].slice(-2);
            // With the walls at its ends, though they have no room under them
            for (let k = bricks(c - 1) ? c - 1 : c; k <= (bricks(end + 1) ? end + 1 : end); k++) styles[k - from] ??= style;
            // Its tower stands on the longest level stretch of roof
            const topOf = (k) => ground.findIndex((row, r) => built[r][k - from] || row[k] === 'M');
            let best = null;
            for (let k = c, start = c; k <= end; k++) {
                if (topOf(k) !== topOf(start)) start = k;
                if (!best || k - start + 1 > best.wide) best = { start, wide: k - start + 1, r: topOf(k) };
            }
            if (best.wide >= 5 && best.r > 1) towers.push({ c: best.start + best.wide / 2 + offset, r: best.r, wide: best.wide, style });
            // On the back wall, a block over head height, some way apart
            const every = 4 + Math.floor(hash(c + offset, 13, 4) * 3);
            for (let r = 1; r < rows - 2; r++) {
                let beside = -1;
                for (let k = c + 3; k < end - 1; k += every) {
                    const open = [-1, 0, 1].every((x) => [-1, 0, 1].every((y) => caves[r + y]?.[k + x - from] && !isSolid(ground[r + y][k + x])));
                    if (open && isSolid(ground[r + 2]?.[k])) {
                        // Never the same twice running
                        const kind = Math.floor(hash(k + offset, r, 6) * DECOR_KINDS);
                        beside = kind === beside ? (kind + 3) % DECOR_KINDS : kind;
                        decor.set(`${k + offset},${r}`, beside);
                    }
                }
            }
        }
        c = end;
    }
    return { styles, lands: new Array(to - from).fill(place), decor, towers, last: before };
}

// ----- Carving -----

const INK = '#0d0c12';
const N = 1, E = 2, S = 4, W = 8; // open sides, as in blocks.js

/** Reliefs, 12 dots wide: l catches the light, d is in shade, k is cut deep. */
const RELIEFS = {
    lotus: ['.....ll.....', '..l.lddl.l..', '.lddlddlddl.', '..lddkkddl..', '.llkkllkkll.', 'ldddkllkdddl', 'ldddkllkdddl', '.llkkllkkll.', '..lddkkddl..', '.lddlddlddl.', '..l.lddl.l..', '.....ll.....'],
    // The face of glory: horns, round eyes, fangs, and garlands from its mouth
    face: ['.l..l..l..l.', '.ll.llll.ll.', '..llddddll..', '.lllllllllk.', '.lkklllkklk.', '.lklkllklkk.', '.lllldllllk.', '..ldlkkldlk.', '..llllllllk.', '.lkwkkkkwkl.', '.l.kwkkwk.l.', 'l..........l'],
    // A horseshoe window with a small head in it
    arch: ['.....ll.....', '....llll....', '...lkkkkl...', '..lkkllkkl..', '.lkkllllkkl.', '.lkklkklkkl.', '.lkkllllkkl.', '.lkkkllkkkl.', 'llkkllllkkll', 'lkkllllllkkl', 'llllllllllll', '.dddddddddd.'],
    // A goose with a flowing tail
    goose: ['............', '..lll.......', '.lklll......', 'kl..ll...l..', '....ll..lll.', '....lllllddl', '...lllllddl.', '...lldddll..', '....lllll...', '.....l.l....', '....ll.ll...', '............'],
    elephant: ['............', '....llllll..', '..llllllllll', '.llklllllldl', '.lllldlllldl', '.ldlldllldd.', '.lllldllldd.', 'kl.lllllldd.', 'l..ll.lldd..', 'l..ll..ldd..', 'kl.ll..ll...', '............'],
    vine: ['............', '.lll....lll.', 'l...l..l...l', 'l.ldl..ldl.l', 'l.lll..lll.l', '.l....l....l', '..llll.llll.', '.l....l....l', 'l.lll..lll.l', 'l.ldl..ldl.l', 'l...l..l...l', '.lll....lll.'],
    // The bull at rest, with its hump
    bull: ['.......l..l.', '.......llll.', '...ll..lkll.', '..llll.lllll', '.lllllllllkk', 'lllldllllll.', 'lkkkkkkkll..', 'llllldllll..', 'ldllldddlll.', '.llllllllll.', 'llllllllllll', 'dddddddddddd'],
    // A dancer, one leg up
    dancer: ['.....ll.....', '....llll....', 'l...lkkl...l', 'll...ll...ll', '.ll.llll.ll.', '..llldd.ll..', '....llll....', '...llddll...', '..lllkllll..', '..ll...dlll.', '.lll....ll..', '.ll....lll..'],
    // The full vase, leaves spilling over its rim
    vase: ['.ll.l..l.ll.', 'l.lll..lll.l', 'l..lllllld.l', '.l.dllllddl.', '...kkkkkk...', '...lllldd...', '..llllllddd.', '.lllllllddd.', '.dllddlldkd.', '..lddlldkd..', '...kkkkkk...', '..lllllldd..'],
    // A lion rearing up
    lion: ['...lll......', '..lllll..l..', '.lklklll.ll.', '.lllllll..l.', '..wkwlll..l.', '..llllll.ll.', 'll.lllllll..', '.lllllllld..', '...lllllld..', 'lllll.lldd..', '......ll.ld.', '.....lll.ll.'],
    // The makara: a trunk turned up, teeth, and a tail like a creeper
    makara: ['.ll.....lll.', 'l..l...l...l', 'l.ll..l..l.l', 'l......l.l.l', '.lll....ll.l', '..lllll...ll', '.lklllllllld', 'llllllldlldd', 'kwkwkllldld.', 'lllllllldd..', '...ll..ld...', '..lll.lll...'],
    diamond: ['.....ll.....', '....lddl....', '...ldkkdl...', '..ldkllkdl..', '.ldkllllkdl.', 'ldkllddllkdl', 'ldkllddllkdl', '.ldkllllkdl.', '..ldkllkdl..', '...ldkkdl...', '....lddl....', '.....ll.....']
};

export function relief(g, name, { light, dim, dark }, x, y) {
    const colors = { l: light, d: dim, k: dark, w: light };
    RELIEFS[name].forEach((row, r) => [...row].forEach((char, c) => {
        if (colors[char]) px(g, colors[char], x + c, y + r);
    }));
}

/** A moulding under a floor: a smooth lip, then petals or beads. */
function moulding(g, face, lit, dim, dark, seed) {
    px(g, lit, 0, 0, ART, 2);
    px(g, face, 0, 2, ART, 1);
    px(g, dark, 0, 3, ART, 1);
    if (seed % 2) {
        for (let x = 0; x < ART; x += 4) {
            px(g, face, x, 4, 3, 2);
            px(g, lit, x, 4, 1, 2);
            px(g, face, x + 1, 6);
            px(g, dark, x + 3, 4, 1, 2);
            px(g, dark, x, 6);
            px(g, dark, x + 2, 6, 2, 1);
        }
    } else {
        px(g, dark, 0, 4, ART, 3);
        for (let x = 0; x < ART; x += 4) {
            px(g, face, x + 1, 4, 2, 2);
            px(g, lit, x + 1, 4);
        }
    }
    px(g, dim, 0, 7, ART, 1);
}

/** A frieze of elephants in step, trunks swinging, 7 dots high from y. */
function elephantRow(g, face, lit, dark, y) {
    px(g, dark, 0, y, ART, 7);
    px(g, face, 2, y + 1, 8, 3);
    px(g, lit, 3, y, 6, 1);
    for (const x of [2, 4, 7, 9]) px(g, face, x, y + 4, 1, 2);
    px(g, lit, 10, y, 3, 1);
    px(g, face, 10, y + 1, 4, 2);
    px(g, dark, 10, y + 2, 1, 1);
    px(g, face, 13, y + 3, 1, 2);
    px(g, lit, 14, y + 5, 1, 1);
    px(g, face, 1, y + 2, 1, 2);
    px(g, face, 0, y + 6, ART, 1);
}

/** A half pillar on the edge of a wall: fluted, with rings; some with a full vase, or a bell under a square slab. */
function pillarFace(g, face, lit, dim, dark, open, seed) {
    px(g, dim, 0, 0, ART, ART);
    if (seed % 4 === 1) {
        px(g, dark, 1, 1, 14, 14);
        relief(g, 'vase', { light: lit, dim: face, dark }, 2, 2);
        return;
    }
    if (seed % 4 === 2) {
        for (const [y, side, tall] of [[0, 0, 3], [4, 2, 2], [6, 1, 3], [9, 3, 2], [12, 2, 4]]) {
            px(g, face, side, y, ART - side * 2, tall);
            px(g, lit, side, y, ART - side * 2, 1);
        }
        px(g, dark, 1, 3, 14, 1);
        px(g, dark, 3, 11, 10, 1);
        return;
    }
    for (let x = 1; x < ART; x += 3) {
        px(g, face, x, 0, 2, ART);
        px(g, lit, x, 0, 1, ART);
    }
    if (seed % 3 === 0) {
        px(g, dark, 0, 4, ART, 8);
        px(g, face, 0, 5, ART, 6);
        px(g, lit, 0, 5, ART, 1);
        for (let x = 2; x < ART; x += 5) {
            px(g, dark, x, 7, 2, 2);
            px(g, lit, x, 7);
        }
    } else {
        px(g, dark, 0, 2, ART, 1);
        px(g, lit, 0, 3, ART, 1);
    }
}

const FACES = {
    laterite(g, { brick: [face, dim, dark], lit }, open, seed) {
        // Cut blocks full of small holes. It does not take fine carving, so that is set in as schist
        px(g, face, 0, 0, ART, ART);
        for (let i = 0; i < 16; i++) px(g, i % 3 ? dim : dark, hash(i, 1, seed) * 15, hash(i, 2, seed) * 15, 1 + (i % 2), 1);
        px(g, lit, 0, 0, ART, 1);
        px(g, lit, 0, 8, ART, 1);
        px(g, dark, 0, 7, ART, 1);
        px(g, dark, 0, 15, ART, 1);
        px(g, dark, 6 + (seed % 3) * 2, 0, 1, 7);
        px(g, dark, 2 + (seed % 2) * 8, 8, 1, 7);
        const schist = { light: '#b4c6b0', dim: '#7c9084', dark: '#2f3b38' };
        if (open & N) moulding(g, '#8fa08a', '#bccbb4', '#62746a', '#2f3b38', seed);
        else if (seed % 4 === 0) {
            px(g, '#62746a', 1, 1, 14, 14);
            px(g, '#2f3b38', 1, 14, 14, 1);
            relief(g, ['lotus', 'diamond'][(seed >> 2) % 2], schist, 2, 2);
        }
    },
    carved(g, { brick: [face, dim, dark], lit }, open, seed) {
        if ((open & (E | W)) && !(open & N)) {
            pillarFace(g, face, lit, dim, dark, open, seed);
            return;
        }
        px(g, face, 0, 0, ART, ART);
        if (open & N) {
            moulding(g, face, lit, dim, dark, seed);
            px(g, dim, 0, 8, ART, 8);
            for (let x = 0; x < ART; x += 8) {
                px(g, face, x + 1, 9, 6, 5);
                px(g, lit, x + 1, 9, 6, 1);
                px(g, dark, x + 3, 11, 2, 2);
            }
            px(g, dark, 0, 15, ART, 1);
            return;
        }
        px(g, dim, 1, 1, 14, 14);
        px(g, lit, 0, 0, ART, 1);
        px(g, dark, 0, 15, ART, 1);
        px(g, dark, 15, 0, 1, ART);
        relief(g, ['lotus', 'face', 'dancer', 'arch', 'makara', 'lion', 'vase', 'vine'][seed % 8], { light: lit, dim: face, dark }, 2, 2);
    },
    rock(g, { brick: [face, dim, dark], lit }, open, seed) {
        // One with the mountain: no joints anywhere, only what the chisel took away
        if ((open & (E | W)) && !(open & N)) {
            pillarFace(g, face, lit, dim, dark, open, seed);
            return;
        }
        px(g, dim, 0, 0, ART, ART);
        for (let i = 0; i < 12; i++) {
            const x = Math.floor(hash(i, 3, seed) * 14);
            const y = Math.floor(hash(i, 4, seed) * 14);
            px(g, i % 2 ? face : dark, x, y, 1, 2);
            px(g, i % 2 ? face : dark, x + 1, y + 2);
        }
        if (open & N) {
            moulding(g, face, lit, dim, dark, seed);
            if (seed % 2) {
                elephantRow(g, face, lit, dark, 8);
                return;
            }
            // A garland below it
            for (let x = 0; x < ART; x++) px(g, face, x, 9 + Math.round(2.4 * Math.sin(((x % 8) / 8) * Math.PI)), 1, 2);
            px(g, lit, 0, 9, 2, 3);
            px(g, lit, 8, 9, 2, 3);
            return;
        }
        if (open & S) {
            // The brow of a hall
            px(g, face, 0, 9, ART, 4);
            px(g, lit, 0, 9, ART, 1);
            for (let x = 1; x < ART; x += 5) px(g, dark, x, 11, 3, 2);
        } else if (seed % 2) relief(g, ['elephant', 'face', 'lion', 'makara'][seed >> 1], { light: face, dim: mix(face, dim, 0.55), dark }, 2, 2);
    },
    mud(g, { brick: [face, dim, dark], lit, paint }, open, seed) {
        // Smoothed by hand, with straw in it, and drawn on in white or red
        px(g, face, 0, 0, ART, ART);
        for (let i = 0; i < 9; i++) px(g, i % 3 ? dim : lit, hash(i, 1, seed) * 13, hash(i, 2, seed) * 15, 2 + (i % 2), 1);
        if (open & N) {
            // The ends of the beams
            px(g, dim, 0, 0, ART, 5);
            px(g, lit, 0, 0, ART, 1);
            px(g, dark, 0, 4, ART, 1);
            for (const x of [2, 10]) {
                px(g, dark, x, 2, 5, 5);
                px(g, '#8a5a30', x + 1, 2, 3, 4);
                px(g, '#b98148', x + 1, 2, 2, 1);
            }
        } else if (seed % 2) {
            // Dots, and a line that winds round them
            for (let x = 0; x < ART; x += 4) {
                px(g, paint, x + 1, 7, 1, 1);
                px(g, paint, x, 5 + ((x / 4) % 2) * 4, 2, 1);
                px(g, paint, x + 2, 6 + ((x / 4) % 2) * 2, 2, 1);
            }
            px(g, paint, 0, 2, ART, 1);
            px(g, paint, 0, 12, ART, 1);
        } else if (seed % 4 === 0) {
            for (const [x, y] of [[7, 3], [3, 7], [11, 7], [7, 11]]) px(g, paint, x, y, 2, 2);
            px(g, paint, 7, 7, 2, 2);
            for (const [x, y] of [[5, 5], [10, 5], [5, 10], [10, 10]]) px(g, paint, x, y);
        }
    },
    palace(g, { brick: [face, dim, dark], lit, paint }, open, seed) {
        // Smooth lime plaster over limestone, with painted bands
        px(g, face, 0, 0, ART, ART);
        px(g, lit, 0, 0, ART, 1);
        if (open & N) {
            moulding(g, face, lit, dim, dark, seed);
            px(g, paint, 0, 9, ART, 5);
            for (let x = 0; x < ART; x += 8) {
                px(g, '#e8c14a', x + 3, 10, 2, 3);
                px(g, '#e8c14a', x + 2, 11, 4, 1);
                px(g, '#3a7a78', x + 7, 11, 1, 1);
            }
            return;
        }
        if (open & (E | W)) {
            px(g, dim, 0, 0, ART, ART);
            for (const x of [2, 7, 12]) {
                px(g, face, x, 0, 3, ART);
                px(g, lit, x, 0, 1, ART);
            }
            if (seed % 3 === 0) {
                px(g, paint, 0, 5, ART, 5);
                px(g, '#e8c14a', 0, 5, ART, 1);
                px(g, '#e8c14a', 0, 9, ART, 1);
            }
            return;
        }
        px(g, dim, 0, 15, ART, 1);
        px(g, dim, 15, 0, 1, ART);
        if (seed % 2) relief(g, ['lotus', 'vine', 'diamond', 'goose'][seed >> 1], { light: paint, dim: '#d9a441', dark: '#3a7a78' }, 2, 2);
    },
    timber(g, { brick: [face, dim, dark], lit, paint }, open, seed) {
        // Teak: posts up a wall, carved beams along a floor
        if (!(open & N) && (open & (E | W))) {
            px(g, dim, 0, 0, ART, ART);
            for (const x of [1, 6, 11]) {
                px(g, face, x, 0, 4, ART);
                px(g, lit, x, 0, 1, ART);
            }
            if (seed % 3 === 0) {
                px(g, paint, 0, 6, ART, 1);
                px(g, paint, 0, 9, ART, 1);
            }
            return;
        }
        px(g, face, 0, 0, ART, ART);
        px(g, lit, 0, 0, ART, 1);
        px(g, dark, 0, 7, ART, 1);
        px(g, dim, 0, 8, ART, 8);
        px(g, dark, 0, 15, ART, 1);
        for (let x = 0; x < ART; x += 8) {
            px(g, dark, x + 1, 2, 6, 4);
            px(g, lit, x + 2, 3, 4, 2);
            px(g, seed % 2 ? paint : face, x + 3, 3, 2, 2);
        }
        if (open & N) for (let x = 0; x < ART; x += 4) {
            px(g, paint, x + 1, 10, 2, 2);
            px(g, dark, x + 1, 12, 2, 1);
        }
        else {
            px(g, face, 0, 9, ART, 3);
            px(g, dark, seed * 2, 10, 4, 1);
        }
    }
};

/** A piece of a house. */
export function drawHouseBlock(g, style, open, seed) {
    FACES[STYLES[style].kind](g, STYLES[style], open, seed);
    if (open & S) px(g, INK, 0, ART - 1, ART, 1);
    if (open & W) px(g, INK, 0, 0, 1, ART);
    if (open & E) px(g, INK, ART - 1, 0, 1, ART);
}

/** The edge of a roof, in place of grass, above the top of the block: small steps, arches, petals or thatch. */
export function drawRoofEdge(g, style, open) {
    const { kind, brick: [face, dim, dark], lit, paint } = STYLES[style];
    // The eave reaches past the walls, and droops
    if (kind !== 'mud') for (const [side, x] of [[W, -4], [E, ART]]) {
        if (!(open & side)) continue;
        px(g, INK, x, 0, 4, 6);
        px(g, lit, x + (side === W ? 1 : 0), 1, 3, 1);
        px(g, face, x + (side === W ? 1 : 0), 2, 3, 3);
    }
    if (kind === 'mud') {
        // Thatch, hanging over
        px(g, INK, 0, -4, ART, 9);
        for (let x = 0; x < ART; x++) {
            const long = 6 + Math.floor(hash(x, 5, style) * 4);
            px(g, x % 3 === 0 ? '#8a6a2e' : x % 3 === 1 ? '#c49a48' : '#a88038', x, -3, 1, long);
        }
        px(g, '#e8c878', 0, -3, ART, 1);
        px(g, '#6f5222', 0, 0, ART, 1);
        return;
    }
    if (kind === 'laterite') {
        // Flat steps, as on a Kadamba tower
        px(g, INK, 0, -2, ART, 2);
        px(g, face, 0, -1, ART, 1);
        px(g, INK, 3, -5, 10, 3);
        px(g, lit, 4, -4, 8, 1);
        px(g, face, 4, -3, 8, 1);
        px(g, face, 4, -2, 8, 1);
        return;
    }
    if (kind === 'rock') {
        px(g, INK, 0, -2, ART, 2);
        for (let x = 0; x < ART; x += 4) {
            px(g, lit, x, -1, 3, 1);
            px(g, dim, x + 3, -1);
        }
        return;
    }
    if (kind === 'timber') {
        px(g, INK, 0, -3, ART, 5);
        for (let x = 0; x < ART; x += 4) {
            px(g, '#c4633f', x, -2, 3, 3);
            px(g, '#e08a5c', x, -2, 2, 1);
            px(g, '#8a3a24', x + 2, -1, 1, 2);
        }
        return;
    }
    // A row of little shrines, each with a round top
    px(g, INK, 0, -1, ART, 1);
    for (const x of [1, 9]) {
        px(g, INK, x - 1, -5, 7, 5);
        px(g, INK, x + 1, -6, 3, 1);
        px(g, face, x, -4, 5, 4);
        px(g, lit, x + 1, -5, 3, 1);
        px(g, lit, x, -4, 1, 3);
        px(g, kind === 'palace' ? paint : dark, x + 2, -3, 1, 3);
    }
}

/** How a style is built: { kind, brick, lit, paint }. */
export const lookOf = (style) => STYLES[style];
export const chipsOf = (style) => STYLES[style].brick;
export const wallOf = (style) => STYLES[style].wall;

// ----- Behind the rooms -----

/** The back wall of a style, in a tile that repeats every four blocks: a pillar, and a carved panel beside it. */
export function houseWall(style) {
    const size = ART * 4;
    return sprite(`houseWall|${style}`, size, size, (g) => {
        const { kind, wall: [dark, middle, light], paint } = STYLES[style];
        px(g, middle, 0, 0, size, size);
        if (kind === 'mud') {
            for (let i = 0; i < 46; i++) px(g, i % 3 ? dark : light, hash(i, 1, style) * 60, hash(i, 2, style) * 63, 3, 1);
            // A post and a beam of wood
            px(g, dark, 27, 0, 8, size);
            px(g, light, 28, 0, 5, size);
            px(g, middle, 31, 0, 2, size);
            px(g, dark, 0, 5, size, 6);
            px(g, light, 0, 6, size, 3);
            return;
        }
        if (kind === 'laterite') {
            for (let r = 0; r < 8; r++) {
                px(g, dark, 0, r * 8 + 7, size, 1);
                for (let x = r % 2 ? 8 : 0; x < size; x += 16) px(g, dark, x, r * 8, 1, 7);
            }
        } else if (kind === 'timber') {
            for (let x = 0; x < size; x += 8) px(g, dark, x, 0, 1, size);
        } else if (kind === 'palace') {
            // Painted all over with small flowers
            for (let y = 4; y < size; y += 8) for (let x = (y % 16 > 8 ? 2 : 6); x < size; x += 8) {
                px(g, light, x, y, 1, 3);
                px(g, light, x - 1, y + 1, 3, 1);
            }
        } else {
            for (let i = 0; i < 30; i++) px(g, dark, hash(i, 1, style) * 62, hash(i, 2, style) * 62, 2, 1);
        }
        const cut = { light, dim: middle, dark };
        // Two panels, with plain wall between them
        for (const [x, y, name] of [[48, 20, style % 2 ? 'dancer' : 'lotus'], [2, 50, style % 2 ? 'bull' : kind === 'rock' ? 'lion' : 'makara']]) {
            px(g, dark, x - 1, y - 1, 15, 14);
            px(g, middle, x, y, 13, 12);
            relief(g, kind === 'timber' ? 'diamond' : name, cut, x, y);
        }
        // The pillar: round or square, with rings, a cushion and a bracket
        const wide = kind === 'rock' ? 18 : 12;
        const x = 32 - wide / 2;
        px(g, dark, x - 2, 0, wide + 4, size);
        px(g, middle, x, 0, wide, size);
        for (let i = 1; i < wide - 2; i += 3) px(g, light, x + i, 0, 1, size);
        px(g, dark, x - 6, 0, wide + 12, 4);
        px(g, light, x - 6, 0, wide + 12, 2);
        px(g, dark, x - 3, 4, wide + 6, 7);
        px(g, light, x - 3, 5, wide + 6, 2);
        px(g, middle, x - 3, 7, wide + 6, 3);
        for (const y of [18, 42, 56]) {
            px(g, dark, x - 2, y, wide + 4, 5);
            px(g, light, x - 1, y + 1, wide + 2, 1);
            px(g, kind === 'palace' || kind === 'timber' ? paint : middle, x - 1, y + 2, wide + 2, 1);
        }
        // A full vase on the shaft, its leaves hanging over at the corners
        if (kind === 'carved' || kind === 'palace' || kind === 'rock') {
            px(g, dark, x - 2, 26, wide + 4, 13);
            relief(g, 'vase', cut, 26, 26);
        }
    });
}

/** What hangs on a back wall, a block wide and dim: a lamp niche, a stone lattice, a relief, a hanging lamp, a cloth, pots, books or a word. */
export const houseDecor = (style, kind) => sprite(`decor|${style}|${kind}`, ART, ART, (g) => {
    const { kind: made, wall: [dark, middle, light], brick: [, dim, edge] } = STYLES[style];
    if (kind === 0) {
        // A niche with a lamp burning in it
        px(g, edge, 3, 2, 10, 13);
        px(g, edge, 5, 1, 6, 1);
        px(g, dim, 2, 14, 12, 1);
        px(g, '#4a2a12', 4, 3, 8, 11);
        px(g, '#8a5420', 5, 5, 6, 8);
        px(g, '#c8823a', 6, 11, 4, 2);
        px(g, '#ffd23c', 7, 7, 2, 4);
        px(g, '#fff0b0', 7, 8, 1, 2);
    } else if (kind === 1) {
        // A window of pierced stone
        px(g, edge, 1, 1, 14, 14);
        for (let y = 2; y < 14; y += 3) for (let x = 2; x < 14; x += 3) {
            px(g, dim, x, y, 2, 2);
            px(g, dark, x + (y % 2), y, 1, 2);
        }
        px(g, dim, 0, 14, 16, 1);
    } else if (kind === 2) {
        px(g, edge, 0, 0, 16, 16);
        px(g, middle, 1, 1, 14, 14);
        relief(g, made === 'mud' ? 'lotus' : made === 'rock' ? 'elephant' : 'face', { light: dim, dim: light, dark: edge }, 2, 2);
    } else if (kind === 3) {
        // A lamp on a chain
        for (let y = 0; y < 7; y++) px(g, y % 2 ? '#8a5f1e' : '#c8963c', 7, y, 2, 1);
        px(g, '#c8963c', 3, 9, 10, 2);
        px(g, '#8a5f1e', 4, 11, 8, 1);
        px(g, '#8a5f1e', 7, 12, 2, 2);
        for (const x of [3, 11]) {
            px(g, '#ffd23c', x, 6, 2, 3);
            px(g, '#fff0b0', x, 7, 1, 1);
        }
    } else if (kind === 5) {
        // The bull, on a stand
        px(g, edge, 0, 13, 16, 3);
        px(g, dim, 0, 13, 16, 1);
        relief(g, 'bull', { light: dim, dim: light, dark: edge }, 2, 2);
    } else if (kind === 6) {
        // A bell on a rope
        px(g, '#8a6230', 7, 0, 2, 5);
        px(g, '#a87a34', 6, 5, 4, 2);
        px(g, '#a87a34', 5, 7, 6, 4);
        px(g, '#8a5f1e', 9, 6, 2, 5);
        px(g, '#d9a441', 4, 11, 8, 1);
        px(g, '#5c3f1c', 7, 12, 2, 2);
    } else if (kind === 7 && made !== 'mud') {
        // ಶ್ರೀ, which opens an inscription, cut in a slab
        px(g, edge, 0, 0, 16, 16);
        px(g, middle, 1, 1, 14, 14);
        carveShri(g, dim, 2, 1);
    } else if (kind === 7 || made === 'laterite') {
        // Books of palm leaf on a shelf, tied between boards
        px(g, edge, 1, 13, 14, 2);
        px(g, dim, 1, 13, 14, 1);
        for (const [x, y, wide] of [[2, 10, 12], [3, 6, 11], [2, 2, 9]]) {
            px(g, '#5c3a1e', x, y, wide, 3);
            px(g, '#b59a62', x, y + 1, wide, 1);
            px(g, '#8c3a26', x + Math.floor(wide / 2), y, 1, 3);
        }
    } else if (made === 'mud') {
        // A shelf with pots
        px(g, edge, 1, 12, 14, 2);
        px(g, dim, 1, 12, 14, 1);
        for (const [x, r] of [[4, 3], [11, 3]]) {
            ball(g, edge, x, 9, r);
            px(g, edge, x - 1, 5, 3, 1);
            px(g, light, x - 2, 8, 1, 2);
        }
    } else {
        // A hanging cloth with a border
        const cloth = { palace: '#2f5a62', timber: '#5a2a4a', rock: '#5a2420', carved: '#6b2f26' }[made];
        px(g, edge, 1, 1, 14, 1);
        px(g, cloth, 2, 2, 12, 11);
        px(g, '#a87a34', 2, 3, 12, 1);
        px(g, '#a87a34', 2, 11, 12, 1);
        for (let x = 3; x < 14; x += 4) {
            px(g, '#a87a34', x, 6, 2, 2);
            px(g, cloth, x - 1, 13, 1, 1);
        }
    }
});
/** Kinds of decor that burn. */
export const isLamp = (kind) => kind === 0 || kind === 3;
