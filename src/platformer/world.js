// How a level is kept. Two layers of the same size:
//   ground: what the world is made of (MATERIALS in tiles.js), '.' for open space
//   things: what is in it (everything else in tiles.js), '.' for nothing
// Rewards may share a cell with ground: they are buried, and have to be dug out.
// Saved, a layer is an array of strings, one a row, top to bottom:
//   { id, name, width, height, scenery?, chase?, ground: [...], things: [...] }
// In memory a layer is an array of arrays of characters.
import { BURIABLE, isSolid } from './tiles.js';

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
    const { grid, map, pits, ...rest } = level;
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
    return { ...rest, width, height, ground: fit(layers.ground), things: fit(layers.things) };
}

export const saveLevel = (level) => ({
    ...level,
    ground: level.ground.map((row) => row.join('')),
    things: level.things.map((row) => row.join(''))
});

/** Which open cells are inside the ground, so that a dark wall is drawn behind them. */
export function findCaves(ground, startCol, endCol) {
    const REACH = 14;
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
                for (let k = r - 1; k >= 0; k--) if (isSolid(ground[k][c])) return true;
                return false;
            };
            cells.push(wall(-1) && wall(1) && roof());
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
    });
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
