// What a level asks for before its finish opens. The pieces in it say so: palm leaves (&) are all to be
// gathered, lamps (*) all have to burn at once, the copper plates (Y) have to be carried there, captives (@)
// have to be freed from their cages, and the guardian (g, in guardian.js) has to be beaten.
import { sound } from './audio.js';
import { chips } from './effects.js';
import { GUARDIAN_HITS } from './guardian.js';
import { burst, gameState, player, showHint, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

export const LAMP_STEPS = 600; // how long a lamp burns

const midX = (e) => e.x + e.width / 2;
const midY = (e) => e.y + e.height / 2;
const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const solidAt = (x, y) => isSolid(gameState.currentLevel.ground[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)]);

export const isLoaded = () => Boolean(gameState.load?.held);

/** Everything the level asks for: { kind, now, count, part } with part from 0 to 1. */
export function objectives() {
    const { leaves, lamps, load, captives, guardian, isInfinite } = gameState;
    const list = [];
    if (guardian) list.push({ kind: 'guardian', now: GUARDIAN_HITS - guardian.hits, count: GUARDIAN_HITS, part: 1 - guardian.hits / GUARDIAN_HITS });
    if (captives.length && !isInfinite) {
        const now = captives.filter((p) => p.free).length;
        list.push({ kind: 'captives', now, count: captives.length, part: now / captives.length });
    }
    if (leaves.length) {
        const now = leaves.filter((l) => l.taken).length;
        list.push({ kind: 'leaves', now, count: leaves.length, part: now / leaves.length });
    }
    if (lamps.length) {
        const burning = lamps.filter((l) => l.lit > 0);
        // The bar is the time left to the lamp that goes out first
        const part = gameState.lampsDone ? 1 : burning.length ? Math.min(...burning.map((l) => l.lit)) / LAMP_STEPS : 0;
        list.push({ kind: 'lamps', now: burning.length, count: lamps.length, part });
    }
    if (load) list.push({ kind: load.held ? 'loadHeld' : 'load', now: load.held ? 1 : 0, count: 1 });
    return list;
}

/** What is still missing: the kind of an objective, or nothing. */
export const missing = () => objectives().find((o) => o.now < o.count)?.kind;

export const OBJECTIVE_HINTS = { leaves: 'leavesHint', lamps: 'lampsHint', load: 'loadHint', captives: 'captivesHint', guardian: 'guardianHint' };

/** The finish was reached too early: says what is missing. */
export function explainMissing() {
    const key = OBJECTIVE_HINTS[missing()];
    if (gameState.hint?.key !== key || gameState.hint.timer < 60) showHint(key);
}

/** Puts the plates down where the player last stood on firm ground. */
export function dropLoad() {
    const { load } = gameState;
    if (!load?.held) return;
    Object.assign(load, { held: false, x: load.safeX, y: load.safeY, vy: 0, let: true });
    sound.playLand();
}

/** On its feet: down sets the plates on the ground. Returns whether it did. */
export function setDown() {
    if (!isLoaded() || !player.onGround || !solidAt(midX(player), player.y + player.height + 4)) return false;
    dropLoad();
    return true;
}

/** Breaks the cage of a captive. Returns whether there was anyone in it. */
export function setFree(captive) {
    if (captive.free) return false;
    Object.assign(captive, { free: true, age: 0 });
    chips(midX(captive), midY(captive), { char: 'X' }, 16, 5);
    sound.playBreak();
    if (missing()) sound.playPower();
    else sound.playMilestone();
    return true;
}

function updateLoad() {
    const { load } = gameState;
    if (!load) return;
    if (load.held) {
        const feet = player.y + player.height;
        if (player.onGround && solidAt(midX(player), feet + 4)) {
            load.safeX = midX(player) - load.width / 2;
            load.safeY = feet - load.height;
        }
        load.x = midX(player) - load.width / 2;
        load.y = player.y - load.height * 0.3;
        return;
    }
    const touching = overlaps(player, load);
    // Not at once again after it has been set down
    if (load.let) load.let = touching;
    else if (touching) {
        load.held = true;
        load.safeX = load.x;
        load.safeY = load.y;
        player.dashTimer = 0;
        sound.playPower();
        return;
    }
    // It falls when the ground under it is gone, and comes back from a pit
    if (!solidAt(midX(load), load.y + load.height + 1)) {
        load.vy = Math.min(load.vy + 0.014 * TILE_SIZE, 0.3 * TILE_SIZE);
        load.y += load.vy;
        if (solidAt(midX(load), load.y + load.height)) load.y = Math.floor((load.y + load.height) / TILE_SIZE) * TILE_SIZE - load.height;
        if (load.y > gameState.rows * TILE_SIZE) Object.assign(load, load.home(), { vy: 0 });
    } else load.vy = 0;
}

export function updateObjectives() {
    for (const leaf of gameState.leaves) {
        if (leaf.taken || !overlaps(player, leaf)) continue;
        leaf.taken = true;
        burst(midX(leaf), midY(leaf), '#f0d79a', 12, 3);
        if (missing()) sound.playPower();
        else sound.playMilestone();
    }

    for (const captive of gameState.captives) captive.age++;

    const { lamps } = gameState;
    if (lamps.length && !gameState.lampsDone) {
        for (const lamp of lamps) {
            if (overlaps(player, lamp)) {
                if (!lamp.lit) {
                    sound.playPower();
                    burst(midX(lamp), lamp.y + lamp.height * 0.3, '#ffd23c', 8, 2);
                }
                lamp.lit = LAMP_STEPS;
            } else if (lamp.lit > 0 && --lamp.lit === 0) sound.playLand();
        }
        if (lamps.every((lamp) => lamp.lit > 0)) {
            gameState.lampsDone = true;
            sound.playMilestone();
        }
    }
    updateLoad();
}
