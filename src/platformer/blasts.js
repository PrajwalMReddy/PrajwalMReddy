// The world that breaks: blocks, falling blocks, barrels, blasts, and what the abilities throw.
// Ground that nothing holds up any more comes down in one piece.
// The bottom row and the ground under a flag never break, so a level can always be finished.
import { sound } from './audio.js';
import { blastCloud, chips } from './effects.js';
import { gameState, placeEntity, player, TILE_SIZE } from './model.js';
import { isSolid, MATERIALS } from './tiles.js';
import { findLoose } from './world.js';

const BLAST = 2.1; // tiles
const GRAVITY = 0.01375;
const ARROW = 0.15; // tiles a step
export const ARROW_EVERY = 150; // steps between the arrows of a stone mouth
export const ABILITY_USES = { bomb: 3, spear: 5, drill: 3 };

const cellAt = (c, r) => gameState.currentLevel.ground[r]?.[c];
const solidAt = (x, y) => isSolid(cellAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)));

const isFixed = (c, r) => MATERIALS[cellAt(c, r)]?.strength === Infinity || r >= gameState.rows - 1 ||
    (r >= gameState.rows - 7 && gameState.flags.some((f) => Math.abs(f.c - c) <= 1));
const canDig = (c, r) => MATERIALS[cellAt(c, r)].strength !== Infinity && !isFixed(c, r);

function drop(c, r) {
    const char = cellAt(c, r);
    empty(c, r);
    gameState.falling.push({
        char, c, from: r, x: c * TILE_SIZE, y: r * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE, vy: 0
    });
}

function empty(c, r) {
    gameState.currentLevel.ground[r][c] = '.';
    gameState.damage.delete(`${c},${r}`);
}

/** Crates, earth and barrels that stood on a cell come down. */
function dropLoose(c, r) {
    for (let above = r - 1; MATERIALS[cellAt(c, above)]?.loose; above--) drop(c, above);
}

/** Empties cells, then lets go of everything they held up. */
function clearCells(cells) {
    for (const [c, r] of cells) empty(c, r);
    for (const [c, r] of cells) dropLoose(c, r);
    const checked = new Set();
    for (const [c, r] of cells) {
        for (const [x, y] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
            if (!isSolid(cellAt(x, y))) continue;
            findLoose(gameState.currentLevel.ground, x, y, isFixed, checked)?.forEach((cell) => drop(...cell));
        }
    }
}

/** Opens a gate. What stood on it falls, but the wall round it stays: a door is no pillar. */
export function openCell(c, r) {
    empty(c, r);
    dropLoose(c, r);
}

function light(c, r, steps) {
    if (!gameState.fuses.some((f) => f.c === c && f.r === r)) gameState.fuses.push({ c, r, steps });
}

/** Sends a barrel along the ground until it meets something. */
function kickBarrel(c, r, dir) {
    clearCells([[c, r]]);
    gameState.thrown.push({
        kind: 'barrel', x: c * TILE_SIZE, y: r * TILE_SIZE, width: TILE_SIZE * 0.9, height: TILE_SIZE * 0.95,
        vx: dir * 0.26 * TILE_SIZE, vy: 0, steps: 70
    });
    sound.playBreak();
}

/**
 * Hits the block at a point. force: 'move' (a dash or a pound: crates, earth and barrels),
 * 'dig' (the drill: stone as well). Returns the character that broke, if any.
 */
export function hitBlock(x, y, force, dir = 0) {
    const c = Math.floor(x / TILE_SIZE);
    const r = Math.floor(y / TILE_SIZE);
    const char = cellAt(c, r);
    if (!isSolid(char)) return null;
    if (char === 'O') {
        if (dir) kickBarrel(c, r, dir);
        else light(c, r, 30);
        return 'O';
    }
    if (!canDig(c, r) || (char === '#' && force !== 'dig')) return null;
    clearCells([[c, r]]);
    chips((c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, { char }, 12, 4);
    sound.playBreak();
    return char;
}

function explode(x, y, on) {
    const ts = TILE_SIZE;
    const reach = BLAST * ts;
    const broken = [];
    for (let r = Math.floor((y - reach) / ts); r <= Math.floor((y + reach) / ts); r++) {
        for (let c = Math.floor((x - reach) / ts); c <= Math.floor((x + reach) / ts); c++) {
            const char = cellAt(c, r);
            const far = Math.hypot((c + 0.5) * ts - x, (r + 0.5) * ts - y);
            if (!isSolid(char) || far > reach) continue;
            if (char === 'O') {
                light(c, r, 8);
                continue;
            }
            if (!canDig(c, r)) continue;
            // Stone right by the blast breaks at once; further out it cracks, and the next one breaks it
            const key = `${c},${r}`;
            const damage = (gameState.damage.get(key) || 0) + (far < 1.5 * ts ? 2 : 1);
            gameState.damage.set(key, damage);
            if (damage < MATERIALS[char].strength) continue;
            broken.push([c, r]);
            chips((c + 0.5) * ts, (r + 0.5) * ts, { char }, 9, 7);
        }
    }
    clearCells(broken);
    gameState.spikes = gameState.spikes.filter((s) => Math.hypot(s.x + s.width / 2 - x, s.y - y) > reach);
    blastCloud(x, y, reach);
    sound.playBlast();
    on.blast(x, y, reach);
}

function updateFuses(on) {
    const due = [];
    gameState.fuses = gameState.fuses.filter((fuse) => {
        fuse.steps--;
        if (cellAt(fuse.c, fuse.r) !== 'O') return false; // it was kicked away, or fell
        if (fuse.steps > 0) return true;
        due.push(fuse);
        return false;
    });
    for (const { c, r } of due) {
        clearCells([[c, r]]);
        explode((c + 0.5) * TILE_SIZE, (r + 0.5) * TILE_SIZE, on);
    }
}

function updateFalling(on) {
    const ts = TILE_SIZE;
    const landed = [];
    for (const block of gameState.falling) {
        block.vy = Math.min(block.vy + GRAVITY * ts, 0.3 * ts);
        block.y += block.vy;
        on.crush(block);
        const below = Math.floor((block.y + ts) / ts);
        if (below >= gameState.rows + 2 || isSolid(cellAt(block.c, below))) landed.push([block, below - 1]);
    }
    if (landed.length === 0) return;
    gameState.falling = gameState.falling.filter((b) => !landed.some(([block]) => block === b));
    for (const [block, r] of landed) {
        const x = block.x + ts / 2;
        if (r >= gameState.rows) continue; // down a pit
        if (block.char === 'O' && r - block.from >= 2) {
            explode(x, (r + 0.5) * ts, on);
            continue;
        }
        const onPlayer = player.x + player.width > block.x && player.x < block.x + ts &&
            player.y + player.height > r * ts + 1 && player.y < (r + 1) * ts;
        // Never shut the player inside a block
        if (onPlayer || isSolid(cellAt(block.c, r))) chips(x, (r + 0.5) * ts, { char: block.char }, 14, 4);
        else gameState.currentLevel.ground[r][block.c] = block.char;
        sound.playLand();
    }
}

function updateThrown(on) {
    const ts = TILE_SIZE;
    const kept = [];
    const blasts = [];
    for (const t of gameState.thrown) {
        t.steps--;
        const hit = on.strike(t);
        if (t.kind === 'spear' || t.kind === 'arrow') {
            if (hit && t.kind === 'arrow') continue;
            t.x += t.vx;
            const tip = t.vx > 0 ? t.x + t.width : t.x;
            const y = t.y + t.height / 2;
            if (solidAt(tip, y)) {
                const c = Math.floor(tip / ts);
                const r = Math.floor(y / ts);
                if (cellAt(c, r) === 'O') light(c, r, 6);
                else {
                    // Stuck in the wall: a step to climb on
                    const at = { box: 'spear', c: c - Math.sign(t.vx), r, dir: Math.sign(t.vx) };
                    // One in the same place takes over from the last
                    const old = gameState.platforms.find((p) => p.box === 'spear' && p.c === at.c && p.r === at.r && p.dir === at.dir);
                    if (old) old.left = 420;
                    else gameState.platforms.push(placeEntity({ ...at, dx: 0, dy: 0, left: 420 }));
                    sound.playLand();
                }
            } else if (t.steps > 0) kept.push(t);
            continue;
        }

        t.vy = Math.min(t.vy + GRAVITY * ts, 0.25 * ts);
        const front = t.vx > 0 ? t.x + t.width + t.vx : t.x + t.vx;
        const wall = solidAt(front, t.y + t.height * 0.5);
        if (wall && t.kind === 'bomb') t.vx *= -0.4;
        else t.x += t.vx;
        const feet = t.y + t.height + t.vy;
        if (t.vy > 0 && (solidAt(t.x + 2, feet) || solidAt(t.x + t.width - 2, feet))) {
            t.y = Math.floor(feet / ts) * ts - t.height;
            t.vy = t.kind === 'bomb' ? -t.vy * 0.4 : 0;
            if (t.kind === 'bomb') t.vx *= 0.7;
        } else {
            t.y += t.vy;
        }
        if (hit || t.steps <= 0 || (wall && t.kind === 'barrel')) blasts.push(t);
        else if (t.y < (gameState.rows + 2) * ts) kept.push(t);
    }
    gameState.thrown = kept;
    blasts.forEach((t) => explode(t.x + t.width / 2, t.y + t.height / 2, on));
}

/** Stone mouths shoot an arrow every so often, while the player is anywhere near. */
function updateMouths() {
    const ts = TILE_SIZE;
    for (const mouth of gameState.mouths) {
        if (Math.abs(mouth.x - player.x) > 30 * ts || Math.abs(mouth.y - player.y) > 16 * ts) continue;
        if (--mouth.timer > 0) continue;
        mouth.timer = ARROW_EVERY;
        const width = ts * 0.8;
        const height = ts * 0.12;
        gameState.thrown.push({
            kind: 'arrow', width, height, x: mouth.x + (mouth.dir > 0 ? ts * 0.5 : ts * 0.5 - width), y: mouth.y + ts * 0.5 - height / 2,
            vx: mouth.dir * ARROW * ts, vy: 0, steps: 400
        });
        sound.playDash();
    }
}

/** Throws a bomb or a spear the way the player faces. */
export function throwAbility(kind) {
    const ts = TILE_SIZE;
    const dir = player.facing;
    const width = ts * (kind === 'spear' ? 0.9 : 0.42);
    const height = ts * (kind === 'spear' ? 0.14 : 0.42);
    gameState.thrown.push({
        kind, width, height,
        x: player.x + player.width / 2 - width / 2,
        y: player.y + player.height * 0.4 - height / 2,
        vx: dir * (kind === 'spear' ? 0.38 : 0.15) * ts + (kind === 'bomb' ? player.vx * 0.6 : 0),
        vy: kind === 'bomb' ? -0.13 * ts : 0,
        steps: kind === 'spear' ? 60 : 50
    });
}

/**
 * One step of everything loose. on: { blast(x, y, reach), crush(block), strike(thrown) => hit },
 * what they do to bugs and the player (physics.js).
 */
export function updateBlasts(on) {
    updateFuses(on);
    updateFalling(on);
    updateMouths();
    updateThrown(on);
    gameState.platforms = gameState.platforms.filter((p) => p.box !== 'spear' || --p.left > 0);
}
