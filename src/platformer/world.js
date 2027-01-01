// How a level is kept. Two layers of the same size:
//   ground: what the world is made of (MATERIALS in tiles.js), '.' for open space
//   things: what is in it (everything else in tiles.js), '.' for nothing
// Rewards may share a cell with ground: they are buried, and have to be dug out.
// Saved, a layer is an array of strings, one a row, top to bottom:
//   { id, name, nameKn?, width, height, scenery?, place?, chase?, bombs?, story?, stones?, ending?, ground: [...], things: [...] }
// scenery is the hour, place the land it is in. story (a card before the level) and ending (shown when the
// last level is done) are texts in both languages: { en, kn }. stones is what the inscriptions say, each by its cell: [{ c, r, en, kn }].
// In memory a layer is an array of arrays of characters.
import { BURIABLE, GATES, isSolid } from './tiles.js';

export const MIN_HEIGHT = 16;
export const MAX_HEIGHT = 48;
export const MAX_WIDTH = 600;

const layer = (width, height) => Array.from({ length: height }, () => new Array(width).fill('.'));

/** Splits rows that mix both layers. A reward with ground on all four sides is buried in it. */
export function splitLayers(rows) {
    const at = (r, c) => rows[r]?.[c];
    const ground = rows.map((row, r) => Array.from(row, (char, c) => {
        if (isSolid(char)) return char;
        const around = [at(r, c - 1), at(r, c + 1), at(r - 1, c), at(r + 1, c)];
        const enclosed = around.every((x) => isSolid(x) || BURIABLE.includes(x));
        const material = around.find((x) => x === '%' || x === '#');
        return BURIABLE.includes(char) && enclosed && material ? material : '.';
    }));
    const things = rows.map((row) => Array.from(row, (char) => (isSolid(char) || !char ? '.' : char)));
    return { ground, things };
}

/** A saved level, ready to use. Levels saved before there were layers have one mixed `grid`. */
export function readLevel(level) {
    const { grid, map, pits, stone, ...rest } = level;
    let layers;
    if (Array.isArray(level.ground)) {
        layers = { ground: level.ground, things: level.things || [] };
    } else {
        layers = splitLayers(grid || map || []);
        // Those had no holes in the floor unless they asked for them
        if (!pits && layers.ground.length) layers.ground[layers.ground.length - 1].fill('#');
    }
    const width = Math.max(1, Math.min(MAX_WIDTH, level.width || layers.ground[0]?.length || 40));
    const height = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, layers.ground.length));
    const fit = (rows) => layer(width, height).map((row, r) => row.map((_, c) => rows[r]?.[c] || '.'));
    // There used to be gems (G)
    const things = fit(layers.things).map((row) => row.map((char) => (char === 'G' ? '.' : char)));
    return { ...rest, width, height, ground: fit(layers.ground), things, stones: readStones(level, things) };
}

/** What each inscription says, from left to right, with an empty text for one that says nothing. */
function readStones({ stones, stone }, things) {
    const found = [];
    things.forEach((row, r) => row.forEach((char, c) => {
        if (char !== 'A') return;
        // All of a level once shared one text (stone)
        const { en = '', kn = '' } = (Array.isArray(stones) ? stones.find((s) => s.c === c && s.r === r) : stone) || {};
        found.push({ c, r, en, kn });
    }));
    return inOrder(found);
}

export const inOrder = (stones) => [...stones].sort((a, b) => a.c - b.c || a.r - b.r);

export const saveLevel = ({ stones = [], ...level }) => ({
    ...level,
    stones: stones.filter(({ en, kn }) => en || kn),
    ground: level.ground.map((row) => row.join('')),
    things: level.things.map((row) => row.join(''))
});

/** Which open cells are inside the ground, so that a dark wall is drawn behind them. */
export function findCaves(ground, startCol, endCol) {
    const caves = cavesIn(ground, startCol, endCol);
    if (!ground.some((row) => row.some((char) => GATES[char]))) return caves;
    // Behind a gate there is whatever its room has, seen once it opens
    const opened = cavesIn(ground.map((row) => row.map((char) => (GATES[char] ? '.' : char))), startCol, endCol);
    return caves.map((row, r) => row.map((cave, i) => (GATES[ground[r][startCol + i]] ? cave || opened[r][i] : cave)));
}

function cavesIn(ground, startCol, endCol) {
    const REACH = 24;
    const LOW = 4; // rows from floor to ceiling
    const HIGH = 8;
    // Under a ceiling with a floor below: a room, however wide and with its doors open
    const inRoom = (c, r) => {
        // A hatch or a ladder in it doesn't make it less of a ceiling
        const covered = (x, y) => {
            if (!ground[y]) return false;
            const side = (step) => [1, 2, 3].find((k) => isSolid(ground[y][x + k * step])) ?? Infinity;
            return isSolid(ground[y][x]) || side(-1) + side(1) <= 4;
        };
        const near = (step) => {
            for (let k = 1; k <= HIGH; k++) if (covered(c, r + k * step)) return k;
            return Infinity;
        };
        const up = near(-1);
        const tall = up + near(1);
        if (tall > HIGH + 1) return false;
        if (tall > LOW + 1) {
            // A high hall: its walls hang from both ends of the ceiling, down to the doors
            return [-1, 1].every((step) => {
                let k = 0;
                while (k < REACH && covered(c + (k + 1) * step, r - up)) k++;
                return [0, 1, 2, 3].some((back) => isSolid(ground[r - up + 1]?.[c + (k - back) * step]));
            });
        }
        let wide = 1;
        for (const step of [-1, 1]) for (let k = 1; k <= 6 && covered(c + k * step, r - up); k++) wide++;
        return wide >= 6;
    };
    return ground.map((row, r) => {
        const cells = [];
        for (let c = startCol; c < endCol; c++) {
            if (row[c] === '#' || row[c] === '%') {
                cells.push(true);
                continue;
            }
            const wall = (step) => {
                for (let k = 1; k <= REACH; k++) if (isSolid(row[c + k * step])) return true;
                return false;
            };
            const roof = () => {
                // One loose stone is no roof
                for (let k = r - 1; k >= 0; k--) if (isSolid(ground[k][c]) && (isSolid(ground[k][c - 1]) || isSolid(ground[k][c + 1]))) return true;
                return false;
            };
            cells.push(inRoom(c, r) || (wall(-1) && wall(1) && roof()));
        }
        return cells;
    });
}

/** Which stone is thin, so is built of bricks: slabs up to two rows high and walls up to two columns wide. */
export function findBuilt(ground, startCol, endCol) {
    const THIN = 2;
    const joined = (c, r) => ground[r]?.[c] === '#' || ground[r]?.[c] === '%';
    const run = (c, r, dc, dr) => {
        let length = 1;
        for (const way of [-1, 1]) {
            for (let k = 1; k <= THIN; k++) {
                const [x, y] = [c + dc * k * way, r + dr * k * way];
                // The ground goes on past the edges
                if (x < startCol || x >= endCol || y >= ground.length || joined(x, y)) length++;
                else break;
            }
        }
        return length;
    };
    return ground.map((row, r) => {
        const cells = [];
        for (let c = startCol; c < endCol; c++) cells.push(row[c] === '#' && (run(c, r, 0, 1) <= THIN || run(c, r, 1, 0) <= THIN));
        return cells;
    }).map((row, r, thin) => row.map((built, i) => {
        if (built || ground[r][startCol + i] !== '#') return built;
        // Where a wall and a floor meet
        const beside = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => joined(startCol + i + dx, r + dy));
        return beside.length > 1 && beside.every(([dx, dy]) => thin[r + dy]?.[i + dx]);
    }));
}

/**
 * The ground joined to the cell at (c, r) if nothing holds it up, else null.
 * held(c, r): this cell carries whatever is joined to it.
 */
export function findLoose(ground, c, r, held, checked) {
    const LIMIT = 220; // anything bigger counts as part of the world
    const seen = new Set();
    const queue = [[c, r]];
    let supported = false;
    while (queue.length) {
        const [x, y] = queue.pop();
        const key = `${x},${y}`;
        if (seen.has(key) || !isSolid(ground[y]?.[x])) continue;
        seen.add(key);
        if (held(x, y) || checked.has(key) || seen.size > LIMIT) {
            supported = true;
            break;
        }
        queue.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
    }
    if (supported) {
        seen.forEach((key) => checked.add(key));
        return null;
    }
    return [...seen].map((key) => key.split(',').map(Number));
}

/** The gates of a level that is about to be played. Opens the reverse ones. */
export function findGates(ground) {
    const gates = [];
    ground.forEach((row, r) => row.forEach((char, c) => {
        if (!GATES[char]) return;
        const { color, reverse } = GATES[char];
        gates.push({ c, r, char, color, reverse, open: reverse });
        if (reverse) row[c] = '.';
    }));
    return gates;
}
