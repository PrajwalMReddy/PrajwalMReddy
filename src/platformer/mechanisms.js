// The puzzle pieces: iron boxes to push, plates and levers, the gates they work, and ladders.
//
// Each colour is one circuit. Its plates count while every one of them has something on it; each lever
// flips it. While a circuit is on, its gates stand open and its reverse gates are shut.
import { sound } from './audio.js';
import { openCell } from './blasts.js';
import { gameState, placeEntity, player, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

const GRAVITY = 0.01375;
const FALL = 0.26;
const PUSH = 0.05; // tiles a step

const cellAt = (c, r) => gameState.currentLevel.ground[r]?.[c];
const solidAt = (x, y) => isSolid(cellAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)));
const overlaps = (a, b) => a.x + a.width > b.x && a.x < b.x + b.width && a.y + a.height > b.y && a.y < b.y + b.height;

export const boxAt = (x, y) => gameState.boxes.some((b) => x > b.x && x < b.x + b.width && y > b.y + 1 && y < b.y + b.height);
export const ladderAt = (x, y) => gameState.ladders.has(`${Math.floor(x / TILE_SIZE)},${Math.floor(y / TILE_SIZE)}`);

const taken = ({ c, r }) => {
    const cell = { x: c * TILE_SIZE + 1, y: r * TILE_SIZE + 1, width: TILE_SIZE - 2, height: TILE_SIZE - 2 };
    return isSolid(cellAt(c, r)) || [player, ...gameState.boxes, ...gameState.enemies, ...gameState.falling].some((e) => !e.dead && overlaps(e, cell));
};

export function flipLever(lever) {
    if (lever.rest > 0) return;
    lever.on = !lever.on;
    lever.rest = 20;
    sound.playLand();
}

function updateSwitches() {
    for (const lever of gameState.levers) {
        if (lever.rest > 0) lever.rest--;
        // Once each time it is reached, not over and over while standing by it
        const touched = overlaps(player, lever);
        if (touched && !lever.touched) flipLever(lever);
        lever.touched = touched;
        if (gameState.thrown.some((t) => overlaps(t, lever))) flipLever(lever);
    }
    for (const plate of gameState.plates) {
        const down = isSolid(cellAt(plate.c, plate.r)) || [player, ...gameState.boxes, ...gameState.enemies].some((e) => !e.dead && overlaps(e, plate));
        if (down !== plate.down) sound.playLand();
        plate.down = down;
    }
    for (const color of ['red', 'blue']) {
        const plates = gameState.plates.filter((p) => p.color === color);
        const flipped = gameState.levers.filter((l) => l.color === color && l.on).length % 2 === 1;
        gameState.circuits[color] = flipped || (plates.length > 0 && plates.every((p) => p.down));
    }
}

export function updateMechanisms() {
    updateSwitches();
    const { ground } = gameState.currentLevel;
    for (const gate of gameState.gates) {
        const open = gate.reverse !== gameState.circuits[gate.color];
        if (open === gate.open) continue;
        if (open) {
            gate.open = true;
            // What stood on it comes down
            if (ground[gate.r][gate.c] === gate.char) openCell(gate.c, gate.r);
        } else if (!taken(gate)) {
            // Never shuts on anything
            gate.open = false;
            ground[gate.r][gate.c] = gate.char;
        }
    }
}

/** Pushes a box along the ground, out from under any box on top of it. Returns how far it went. */
export function pushBox(box, dx) {
    if (box.vy > 0 || box.sliding) return 0;
    const step = Math.sign(dx) * Math.min(Math.abs(dx), PUSH * TILE_SIZE);
    const front = step > 0 ? box.x + box.width + step : box.x + step;
    if (front < 0 || solidAt(front, box.y + 4) || solidAt(front, box.y + box.height - 4)) return 0;
    const moved = { x: box.x + step, y: box.y + 2, width: box.width, height: box.height - 4 };
    if (gameState.boxes.some((b) => b !== box && overlaps(b, moved))) return 0;
    box.x += step;
    return step;
}

/** Boxes rest on whatever is under their middle; past an edge they drop straight down the next column. */
export function moveBoxes(crush) {
    const ts = TILE_SIZE;
    for (const box of gameState.boxes) {
        const from = { x: box.x, y: box.y };
        if (box.ride) {
            box.x += box.ride.dx;
            box.y = box.ride.y - box.height;
        }
        box.ride = null;
        box.sliding = false;
        const mid = box.x + box.width / 2;
        const bottom = box.y + box.height;
        const vy = Math.min(box.vy + GRAVITY * ts, FALL * ts);
        const next = bottom + vy;
        const under = (p) => mid > p.x && mid < p.x + p.width && bottom <= p.y + Math.abs(p.dy || 0) + 2 && next >= p.y;
        const support = gameState.platforms.find((p) => !p.gone && under(p)) || gameState.boxes.find((b) => b !== box && under(b));
        if (solidAt(mid, next)) {
            box.y = Math.floor(next / ts) * ts - box.height;
            if (box.vy > 0.08 * ts) sound.playLand();
            box.vy = 0;
        } else if (support) {
            box.y = support.y - box.height;
            box.vy = 0;
            box.ride = support;
            if (support.box === 'crumble' && !support.timer) support.timer = 24;
        } else {
            const target = Math.floor(mid / ts) * ts;
            const off = target - box.x;
            box.sliding = true;
            box.x += Math.sign(off) * Math.min(Math.abs(off), 0.12 * ts);
            const beneath = player.x + player.width > box.x + 2 && player.x < box.x + box.width - 2 && player.y + 2 >= bottom - 2 && player.y < next;
            // A box half pulled out from under it still holds it up
            const corner = gameState.boxes.find((b) => b !== box && bottom <= b.y + 2 && next >= b.y && box.x + box.width > b.x + 1 && box.x < b.x + b.width - 1);
            if (Math.abs(off) < 1 && corner) {
                box.y = corner.y - box.height;
                box.vy = 0;
                box.ride = corner;
                box.sliding = false;
            } else if (Math.abs(off) < 1 && !beneath) {
                box.vy = vy;
                box.y += vy;
                if (vy > 0.05 * ts) crush(box);
            } else {
                box.vy = 0;
            }
        }
        if (box.y > (gameState.rows + 3) * ts) Object.assign(placeEntity(box), { vy: 0, ride: null }); // back where it began
        box.dx = box.x - from.x;
        box.dy = box.y - from.y;
    }
}

/** After losing a life: boxes return to where they began, so that none stays stuck. */
export const resetBoxes = () => gameState.boxes.forEach((box) => Object.assign(placeEntity(box), { vy: 0, ride: null, dx: 0, dy: 0 }));
