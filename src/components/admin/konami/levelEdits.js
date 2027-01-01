// Changes to a level in the editor. Each takes a level (as readLevel gives it) and returns a new one.
import { BURIABLE, isSolid } from '../../../platformer/tiles';

const blank = (width, height) => Array.from({ length: height }, () => new Array(width).fill('.'));
const copy = (level) => ({ ...level, ground: level.ground.map((row) => [...row]), things: level.things.map((row) => [...row]) });
const isInside = (level, r, c) => r >= 0 && r < level.height && c >= 0 && c < level.width;

// A level has one of each of these: the start, the finish, the copper plates and the guardian
const ONLY_ONE = ['P', 'F', 'Y', 'g'];
function takeAway(level, char) {
    level.things.forEach((row) => row.forEach((x, c) => { if (x === char) row[c] = '.'; }));
}

function put(level, r, c, tool) {
    if (!isInside(level, r, c)) return;
    if (tool === '.') {
        level.ground[r][c] = '.';
        level.things[r][c] = '.';
    } else if (isSolid(tool)) {
        level.ground[r][c] = tool;
        // Only rewards can be buried
        if (!BURIABLE.includes(level.things[r][c])) level.things[r][c] = '.';
    } else {
        if (ONLY_ONE.includes(tool)) takeAway(level, tool);
        level.things[r][c] = tool;
        if (!BURIABLE.includes(tool)) level.ground[r][c] = '.';
    }
}

/** cells: [[row, column], ...] */
export function paint(level, cells, tool) {
    const next = copy(level);
    cells.forEach(([r, c]) => put(next, r, c, tool));
    return next;
}

const cellsOf = ({ rMin, rMax, cMin, cMax }) => {
    const cells = [];
    for (let r = rMin; r <= rMax; r++) for (let c = cMin; c <= cMax; c++) cells.push([r, c]);
    return cells;
};

export const fillBox = (level, box, tool) => paint(level, cellsOf(box), tool);
export const eraseBox = (level, box) => paint(level, cellsOf(box), '.');

export const copyBox = (level, { rMin, rMax, cMin, cMax }) => ({
    ground: level.ground.slice(rMin, rMax + 1).map((row) => row.slice(cMin, cMax + 1)),
    things: level.things.slice(rMin, rMax + 1).map((row) => row.slice(cMin, cMax + 1))
});

/** Open cells of the piece leave what is there. Copies of what there can only be one of are left out: moved ones come along. */
export function pasteBox(level, piece, r0, c0, isMove = false) {
    const next = copy(level);
    piece.ground.forEach((row, r) => row.forEach((ground, c) => {
        const thing = piece.things[r][c];
        if (ground !== '.') put(next, r0 + r, c0 + c, ground);
        if (thing !== '.' && (isMove || !ONLY_ONE.includes(thing))) {
            put(next, r0 + r, c0 + c, thing);
            if (ground === '.' && isInside(next, r0 + r, c0 + c)) next.ground[r0 + r][c0 + c] = '.';
        }
    }));
    return next;
}

export const moveBox = (level, box, dr, dc) =>
    pasteBox(eraseBox(level, box), copyBox(level, box), box.rMin + dr, box.cMin + dc, true);

export function fillFloor(level) {
    const row = level.height - 1;
    return fillBox(level, { rMin: row, rMax: row, cMin: 0, cMax: level.width - 1 }, '#');
}

const has = (level, char) => level.things.some((row) => row.includes(char));

// The start and the finish are always somewhere
function withEnds(level) {
    if (!has(level, 'P')) put(level, level.height - 2, Math.min(2, level.width - 1), 'P');
    if (!has(level, 'F')) put(level, level.height - 2, Math.max(0, level.width - 3), 'F');
    return level;
}

export const clearLevel = (level) => withEnds(fillFloor({
    ...level, ground: blank(level.width, level.height), things: blank(level.width, level.height)
}));

export const newLevel = (id, name) => clearLevel({ id, name, width: 40, height: 22 });

/** Columns are added or cut on the right, rows at the top, so the floor stays where it is. */
export function resizeLevel(level, width, height) {
    const shift = height - level.height;
    const fit = (rows, isGround) => blank(width, height).map((row, r) => row.map((_, c) => {
        if (c >= level.width) return isGround && r === height - 1 ? '#' : '.';
        return rows[r - shift]?.[c] ?? '.';
    }));
    return withEnds({ ...level, width, height, ground: fit(level.ground, true), things: fit(level.things, false) });
}
