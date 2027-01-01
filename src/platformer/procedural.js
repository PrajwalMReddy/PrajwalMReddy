// The endless run. Each stage is a different kind of place, built from rooms, islands or hills that
// never come out the same twice, and ends at a flag with three gifts of which one can be taken.
//
// The rule that keeps it fair: there is always a way along that needs only running, jumping, dashing and
// pounding. Ladders, springs, blasts and switches open better ways, never the only one.
import { SET_PIECES } from './setPieces.js';
import { isSolid } from './tiles.js';

const FLOOR = 15; // the row the ground begins at
export const INFINITE_ROWS = 22;
const OUTPOST = 13; // columns round the flag

const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const chance = (p) => Math.random() < p;
const pickOne = (options) => options[Math.floor(Math.random() * options.length)];

/** The kinds of stage. The first ones come in this order, then they are drawn by lot. */
export const STAGE_KINDS = ['town', 'islands', 'mine', 'works', 'heights'];
export function stageKind(stage, last = null) {
    if (stage <= STAGE_KINDS.length) return STAGE_KINDS[stage - 1];
    return pickOne(STAGE_KINDS.filter((kind) => kind !== last));
}

/** A stage while it is being drawn: it grows to the right, a stretch at a time. */
function drawing(stage) {
    const grid = Array.from({ length: INFINITE_ROWS }, () => []);
    const flats = []; // columns with nothing under or over them: a shaft may go down there
    return {
        stage,
        grid,
        flats,
        get length() { return grid[0].length; },
        /** Adds columns; the ground is `top` rows down, or missing (null). Returns the first one. */
        add(count, top = FLOOR) {
            const from = grid[0].length;
            grid.forEach((row, r) => { for (let i = 0; i < count; i++) row.push(top !== null && r >= top ? '#' : '.'); });
            return from;
        },
        put(c, r, char) {
            if (r >= 0 && r < INFINITE_ROWS && c >= 0 && c < grid[0].length) grid[r][c] = char;
        },
        fill(c0, c1, r0, r1, char) {
            for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.put(c, r, char);
        }
    };
}

/** Bugs by how far the run has come. */
function bug(stage) {
    const roll = Math.random();
    if (stage >= 2 && roll < 0.22) return 'W';
    if (stage >= 3 && roll < 0.46) return 'R';
    if (stage >= 4 && roll < 0.62) return 'Z';
    return 'E';
}

/** An arch of coins over a jump. */
function arch(d, from, count, row) {
    for (let i = 0; i < count; i++) d.put(from + i, row - Math.round(Math.sin(((i + 0.5) / count) * Math.PI) * 1.6), 'C');
}

function plain(d, count) {
    const from = d.add(count);
    for (let c = from; c < from + count; c++) d.flats.push(c);
    return from;
}

function pit(d, most = 4) {
    const wide = between(2, Math.min(most, 3 + Math.floor(d.stage / 3)));
    const from = d.add(wide, null);
    arch(d, from, wide, 12);
}

function setPiece(d, name) {
    const rows = SET_PIECES[name];
    const from = d.add(rows[0].length, null);
    rows.forEach((row, i) => [...row].forEach((char, c) => {
        const r = FLOOR + 1 - rows.length + i;
        d.put(from + c, r, char === '?' ? pickOne(['4', '5', '6', 'C', 'O', 'E']) : char);
    }));
    // Under solid ground, more ground
    rows[rows.length - 1].split('').forEach((char, c) => { if (char === '#') d.fill(from + c, from + c, FLOOR + 1, INFINITE_ROWS - 1, '#'); });
}

// ----- Town: houses with rooms. Through them by the doors, or up the ladder and over the roofs -----

const SHAPES = ['block', 'stepped', 'hall', 'ruin', 'tower'];

/** One house; its shape is never that of the one before. Returns the shape. */
function house(d, last) {
    const shape = pickOne(SHAPES.filter((s) => s !== last));
    const most = Math.min(3, 1 + Math.ceil(d.stage / 2));
    const [storeys, high, wide] = {
        block: [between(1, most), pickOne([4, 5]), between(9, 13)],
        stepped: [Math.max(2, most), 4, between(14, 18)],
        hall: [1, between(6, 8), between(12, 17)],
        ruin: [2, pickOne([4, 5]), between(10, 14)],
        tower: [3, 4, 8]
    }[shape];
    const tall = Math.min(high, Math.floor(12 / storeys));
    const a = d.add(wide);
    const endOf = (s) => a + wide - 1 - (shape === 'stepped' ? s * 4 : 0); // each storey shorter than the one under it
    const roof = FLOOR - storeys * tall;
    for (let s = 0; s < storeys; s++) {
        const b = endOf(s);
        const floor = FLOOR - s * tall;
        const ceiling = floor - tall;
        d.fill(a, b, ceiling, ceiling, '#');
        // Walls, with doors below and windows above
        for (const wall of [a, b]) {
            d.fill(wall, wall, ceiling + 1, floor - 4, '#');
            if (tall === 4) d.put(wall, ceiling + 1, s > 0 ? '#' : '.');
            // The way on is never walled up
            if (s > 0 && shape !== 'ruin' && chance(0.5)) d.fill(wall, wall, ceiling + 2, floor - 1, wall === b ? 'X' : pickOne(['#', 'X']));
        }
        const inside = [];
        for (let c = a + 4; c < b - 1; c++) inside.push(c);
        const take = () => inside.splice(Math.floor(Math.random() * inside.length), 1)[0];
        const things = [bug(d.stage), 'C', 'C', chance(0.4) ? 'O' : 'C'];
        if (s > 0) things.push(pickOne(['4', '5', '6', '1', '2', 'C']), 'C');
        if (shape === 'hall') {
            // Galleries of planks, with something good on the upper one
            d.fill(a + 5, a + 7, floor - 3, floor - 3, '=');
            d.fill(b - 4, b - 2, floor - (tall > 6 ? 5 : 4), floor - (tall > 6 ? 5 : 4), '=');
            d.put(b - 3, floor - (tall > 6 ? 6 : 5), pickOne(['1', '2', '3', '4', '5', '6']));
            d.put(a + 6, floor - 4, 'C');
        }
        for (const char of things) {
            if (inside.length === 0) break;
            const c = take();
            d.put(c, char === 'W' ? floor - 2 : floor - 1, char);
        }
        // Something in the way below: dash through it, or over it where the room is tall
        if (s === 0 && chance(0.6)) d.fill(b - 1, b - 1, floor - (tall > 4 ? 2 : 3), floor - 1, pickOne(['X', '%', 'X']));
        // On the terrace over it
        if (shape === 'stepped' && s < storeys - 1) for (const c of [b - 2, b]) d.put(c, ceiling - 1, 'C');
    }
    const b = endOf(storeys - 1);
    // The ladder goes through every floor
    for (let r = roof; r < FLOOR; r++) d.put(a + 2, r, 'L');
    if (shape === 'ruin') {
        // The roof has fallen in, and lies about
        const hole = between(a + 4, b - 5);
        d.fill(hole, hole + 2, roof, roof, '.');
        d.fill(hole, hole + 1, FLOOR - tall - 1, FLOOR - tall - 1, '%');
        d.fill(b - 1, b, roof, roof, '.');
        d.fill(b, b, roof + 1, FLOOR - tall - 1, '.');
        d.put(b - 3, roof - 1, 'C');
        return shape;
    }
    // On the roof
    for (let c = a + 4; c <= b - 1; c += 2) d.put(c, roof - 1, 'C');
    if (shape === 'tower') for (const c of [a, b]) d.put(c, roof - 1, '#');
    else {
        if (chance(0.5)) d.put(b - 2, roof - 1, bug(d.stage));
        if (chance(0.35)) d.put(a + 6, roof - 1, 'X');
    }
    return shape;
}

function town(d, length) {
    let shape = null;
    while (d.length < length) {
        shape = house(d, shape);
        if (chance(0.6)) {
            plain(d, 2);
            pit(d);
            plain(d, 3);
        } else {
            const from = plain(d, between(5, 8));
            d.put(from + 3, FLOOR - 1, pickOne([bug(d.stage), 'S', 'X', 'O']));
        }
    }
}

// ----- Islands: over nothing at all. Planks, lifts and springs -----

function islands(d, length) {
    let top = FLOOR;
    while (d.length < length) {
        const kind = pickOne(['gap', 'gap', 'ride', 'crumble', 'spring', 'lift']);
        if (kind === 'gap') {
            const wide = between(2, 4);
            const from = d.add(wide, null);
            arch(d, from, wide, Math.max(3, top - 3));
        } else if (kind === 'ride') {
            const from = d.add(8, null);
            d.put(from + 4, top - 1, 'H');
            for (const c of [2, 4, 6]) d.put(from + c, top - 3, 'C');
        } else if (kind === 'crumble') {
            const wide = between(6, 10);
            const from = d.add(wide, null);
            for (let c = 1; c < wide - 1; c++) d.put(from + c, top - 1, 'B');
            for (let c = 2; c < wide - 1; c += 2) d.put(from + c, top - 3, 'C');
        } else if (kind === 'spring') {
            const from = d.add(3, null);
            d.fill(from, from, top, top, '#');
            d.put(from, top - 1, 'S');
            for (let i = 2; i < 6; i++) d.put(from + 1, top - 1 - i, 'C');
        } else {
            const from = d.add(5, null);
            d.put(from + 2, top, 'V');
            d.put(from + 2, top - 5, pickOne(['C', '1', '2', '3']));
        }
        // The next island: never more than a jump higher
        top = Math.max(9, Math.min(FLOOR + 1, top + between(-2, 2)));
        const wide = between(4, 8);
        const from = d.add(wide, null);
        for (let c = 0; c < wide; c++) {
            const deep = 1 + Math.round(Math.sin(((c + 0.5) / wide) * Math.PI) * 3);
            d.fill(from + c, from + c, top, top + deep, '#');
        }
        const thing = pickOne(['bug', 'bug', 'X', 'O', 'high', 'coins']);
        if (thing === 'bug' && wide > 5) d.put(from + wide - 2, top - 1, bug(d.stage));
        else if (thing === 'high') {
            d.fill(from + 1, from + 3, top - 4, top - 4, '=');
            d.put(from + 2, top - 5, pickOne(['4', '5', '6', '1', '2', '3']));
        } else if (thing === 'coins') for (let c = 1; c < wide - 1; c++) d.put(from + c, top - 1, 'C');
        else if (wide > 4 && thing.length === 1) d.put(from + 2, top - 1, thing);
    }
    d.add(2, null);
}

// ----- Mine: a hill of loose earth with a gallery through it. Dig, blast, or climb over -----

function hill(d) {
    const wide = between(20, 28);
    const high = between(5, 8);
    const from = d.add(wide);
    const topOf = (i) => FLOOR - Math.min(high, 1 + i, wide - i);
    for (let i = 0; i < wide; i++) d.fill(from + i, from + i, topOf(i), FLOOR - 1, '%');
    // Steel holds the gallery up
    d.fill(from + 4, from + wide - 5, FLOOR - 4, FLOOR - 4, 'M');
    d.fill(from + 2, from + wide - 3, FLOOR - 3, FLOOR - 1, '.');
    d.fill(from, from + 1, FLOOR - 3, FLOOR - 1, '.');
    d.fill(from + wide - 2, from + wide - 1, FLOOR - 3, FLOOR - 1, '.');
    for (let c = from + 5; c < from + wide - 5; c += between(5, 7)) {
        d.fill(c, c, FLOOR - 3, FLOOR - 1, pickOne(['%', 'X', '%']));
        d.put(c + 2, FLOOR - 1, pickOne([bug(d.stage).replace('W', 'E'), 'O', 'C']));
        d.put(c + 3, FLOOR - 2, 'C');
    }
    // Buried in the hill
    for (let i = 0; i < 6; i++) {
        const c = between(4, wide - 5);
        const r = between(topOf(c) + 1, FLOOR - 5);
        if (r > topOf(c)) d.put(from + c, r, pickOne(['C', 'C', 'O', '4', '6', '1']));
    }
    const middle = from + Math.floor(wide / 2);
    d.put(middle, topOf(middle - from) - 1, bug(d.stage));
    for (const i of [-4, -2, 2, 4]) d.put(middle + i, topOf(middle + i - from) - 1, 'C');
}

function mine(d, length) {
    while (d.length < length) {
        hill(d);
        if (chance(0.5)) setPiece(d, pickOne(['BUNKER', 'POWDER_STACK', 'COLLAPSE', 'CRATE_CELLAR', 'CAGED', 'STABLE']));
        plain(d, 3);
        if (chance(0.5)) {
            pit(d);
            plain(d, 4);
        }
    }
}

// ----- Works: switches. The quick way is behind a gate; the slow way is over it -----

function gatehouse(d) {
    const from = d.add(17);
    const [plate, gate] = pickOne([['I', 'D'], ['J', 'N']]);
    // A lever up on a plank opens the vault under it
    d.fill(from + 6, from + 14, FLOOR - 4, FLOOR - 4, 'M');
    d.fill(from + 6, from + 6, FLOOR - 3, FLOOR - 1, gate);
    d.fill(from + 14, from + 14, FLOOR - 3, FLOOR - 1, gate);
    d.fill(from + 1, from + 3, FLOOR - 3, FLOOR - 3, '='); // room to stand left of it, and push
    d.put(from + 2, FLOOR - 4, plate);
    d.put(from + 4, FLOOR - 1, chance(0.5) ? 'S' : '.');
    for (let c = from + 8; c < from + 13; c++) d.put(c, FLOOR - 2, 'C');
    d.put(from + 10, FLOOR - 1, pickOne(['1', '2', '3', '4', '5', '6']));
    for (let c = from + 8; c < from + 14; c += 2) d.put(c, FLOOR - 5, chance(0.3) ? '^' : '.');
}

function pressBridge(d) {
    // An iron box holds the plate down; without it, jump
    const a = d.add(9);
    d.put(a + 3, FLOOR - 1, 'Q');
    d.put(a + 6, FLOOR - 1, 'U');
    const b = d.add(4, null);
    d.fill(b, b + 3, FLOOR, FLOOR, 'n');
    arch(d, b, 4, 12);
    const c = d.add(4);
    d.put(c + 2, FLOOR - 1, bug(d.stage));
}

function works(d, length) {
    while (d.length < length) {
        pickOne([gatehouse, gatehouse, pressBridge])(d);
        const from = plain(d, between(5, 8));
        if (chance(0.6)) d.put(from + 3, FLOOR - 1, bug(d.stage));
        setPiece(d, pickOne(['SPIKE_HOP', 'SPIKE_ALLEY', 'MOVING_BRIDGE', 'BARREL_CAMP', 'LIFT', 'ARROW_WALK', 'CAGED']));
        plain(d, 3);
    }
}

// ----- Heights: a tower of ledges with a spring at its foot, and a long way down after it -----

function heights(d, length) {
    while (d.length < length) {
        const steps = between(3, 5);
        for (let i = 1; i <= steps; i++) {
            const from = d.add(between(3, 5), FLOOR - i * 2);
            const top = FLOOR - i * 2;
            d.put(from + 1, top - 1, pickOne(['C', 'C', bug(d.stage), 'X']));
            if (chance(0.3)) d.put(from + 2, top - 1, '^');
        }
        const top = FLOOR - steps * 2;
        const peak = d.add(5, top);
        d.put(peak + 2, top - 1, 'S');
        d.fill(peak + 3, peak + 8, Math.max(2, top - 7), Math.max(2, top - 7), '=');
        // Off the edge, with coins all the way down
        const drop = plain(d, 9);
        d.fill(peak + 5, peak + 8, Math.max(2, top - 7), Math.max(2, top - 7), '=');
        for (let c = peak + 4; c <= peak + 8; c++) d.put(c, Math.max(2, top - 7) - 1, 'C');
        for (let r = top; r < FLOOR - 1; r += 2) d.put(drop + 2, r, 'C');
        d.put(drop + 6, FLOOR - 1, bug(d.stage));
        if (chance(0.6)) {
            pit(d);
            plain(d, 4);
        }
        setPiece(d, pickOne(['SPRING_RISE', 'CRUMBLE_RUN', 'MOUND', 'SPIKE_HOP', 'ROPE_SLIDE', 'ROPE_SLIDE']));
        plain(d, 3);
    }
}

const BUILD = { town, islands, mine, works, heights };

/** A room under the ground, with a way in and a spring at the far end that throws the player out. */
function digRoom(d) {
    const { grid } = d;
    const open = new Set(d.flats.filter((c) => [-1, 0, 1, 2].every((k) => grid[FLOOR][c + k] === '#' && !isSolid(grid[FLOOR - 1][c + k]))));
    const spots = [];
    for (const a of open) for (const b of open) if (b - a >= 11 && b - a <= 26 && open.has(a + 1) && open.has(b + 1)) spots.push([a, b]);
    if (spots.length === 0) return;
    const [a, b] = pickOne(spots);
    const top = FLOOR + 2;
    const bottom = FLOOR + 5;
    for (let r = top - 1; r < INFINITE_ROWS; r++) {
        for (let c = a - 1; c <= b + 2; c++) {
            const inside = c >= a && c <= b + 1 && r >= top && r < bottom;
            grid[r][c] = inside || (r === top - 1 && grid[FLOOR][c] !== '#') ? '.' : '#';
        }
    }
    const plug = chance(0.5) ? '%' : '.';
    for (const [c, char] of [[a, plug], [a + 1, plug], [b, '.'], [b + 1, '.']]) {
        for (const r of [FLOOR, FLOOR + 1]) grid[r][c] = char;
        grid[FLOOR - 1][c] = '.';
    }
    for (const c of [a + 3, b - 2]) if (grid[top - 1][c] === '#') grid[top - 1][c] = 'M';
    d.fill(b, b + 1, bottom - 1, bottom - 1, 'S');
    for (let c = a + 3; c < b - 1; c += 2) grid[bottom - 2][c] = 'C';
    grid[bottom - 1][a + 4] = pickOne(['E', 'O', 'X']);
    grid[bottom - 1][Math.floor((a + b) / 2)] = pickOne(['1', '2', '3', '4', '5', '6']);
}

/** The flag, and three gifts at three heights. Taking one puts the others out of reach (model.js). */
function outpost(d) {
    const from = d.add(OUTPOST);
    d.put(from + 2, FLOOR - 1, 'F');
    const gifts = ['1', '2', '3', '4', '5', '6'].sort(() => Math.random() - 0.5);
    d.fill(from + 4, from + 5, FLOOR - 6, FLOOR - 6, '=');
    d.put(from + 4, FLOOR - 7, gifts[0]);
    d.fill(from + 6, from + 7, FLOOR - 3, FLOOR - 3, '=');
    d.put(from + 7, FLOOR - 4, gifts[1]);
    d.put(from + 10, FLOOR - 1, gifts[2]);
    return from;
}

/** One stage: { grid, length, kind, outpost }, the last being the column its end begins at. */
export function generateStage(stage, last = null) {
    const kind = stageKind(stage, last);
    const d = drawing(stage);
    const start = plain(d, stage === 1 ? 8 : 4);
    if (stage === 1) d.put(start + 2, FLOOR - 1, 'P');
    BUILD[kind](d, 58 + Math.min(20, stage * 2));
    plain(d, 3);
    if (kind !== 'islands') digRoom(d);
    const end = outpost(d);
    return { grid: d.grid, length: d.length, kind, outpost: end };
}

const GOALS = [
    { kind: 'bugs', count: (stage) => 3 + Math.min(5, stage) },
    { kind: 'coins', count: (stage) => 15 + Math.min(20, stage * 3) },
    { kind: 'combo', count: (stage) => 6 + Math.min(10, stage) }
];
/** Something to do on the way: a different kind each time. */
export function pickGoal(stage, last = null) {
    const { kind, count } = pickOne(GOALS.filter((goal) => goal.kind !== last));
    return { kind, count: count(stage), now: 0 };
}
