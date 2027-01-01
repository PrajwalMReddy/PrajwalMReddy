// The guardian (g): a stone lion as big as a room. Too hard to hurt while it stands, it can be made to run
// into a wall, and while it is dazed a leap onto its head cracks it. Blasts and falling stone crack it too.
// Three cracks and it falls to pieces.
import { sound } from './audio.js';
import { hitBlock } from './blasts.js';
import { chips, dust } from './effects.js';
import { gameState, placeEntity, player, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

const GRAVITY = 0.01375;
const WALK = 0.028;
const WAVE = 0.12; // tiles a step
export const GUARDIAN_HITS = 3;

const solidAt = (x, y) => isSolid(gameState.currentLevel.ground[Math.max(0, Math.floor(y / TILE_SIZE))]?.[Math.floor(x / TILE_SIZE)]);
const midX = (e) => e.x + e.width / 2;
const overlaps = (a, b, inset = 0) => a.x < b.x + b.width - inset && a.x + a.width > b.x + inset && a.y < b.y + b.height - inset && a.y + a.height > b.y + inset;

export const isDazed = () => gameState.guardian?.mode === 'dazed';

function turnTo(beast, mode, timer) {
    beast.mode = mode;
    beast.timer = timer;
}

/** A crack. Returns whether it did any harm. */
export function crack() {
    const beast = gameState.guardian;
    if (!beast || beast.hits <= 0 || beast.mode === 'hurt' || beast.mode === 'asleep') return false;
    beast.hits--;
    const x = midX(beast);
    const y = beast.y + beast.height / 2;
    chips(x, y, { bug: 'walker' }, beast.hits ? 26 : 90, beast.hits ? 7 : 10);
    sound.playBreak();
    if (beast.hits === 0) {
        beast.mode = 'fallen';
        gameState.waves = [];
        sound.playBlast();
        sound.playMilestone();
    } else turnTo(beast, 'hurt', 50);
    return true;
}

/** Ripples that run along the ground both ways from where it lands. */
function stamp(beast, on) {
    const feet = beast.y + beast.height;
    for (const dir of [-1, 1]) gameState.waves.push({ x: midX(beast) + dir * beast.width * 0.4, feet, dir, left: 75 });
    dust(beast.x, feet, 8, -4);
    dust(beast.x + beast.width, feet, 8, 4);
    sound.playBlast();
    on.shake(10);
}

function moveWaves(on) {
    const ts = TILE_SIZE;
    gameState.waves = gameState.waves.filter((wave) => {
        wave.x += wave.dir * WAVE * ts;
        const ends = --wave.left <= 0 || solidAt(wave.x, wave.feet - ts * 0.3) || !solidAt(wave.x, wave.feet + 3);
        const box = { x: wave.x - ts * 0.25, y: wave.feet - ts * 0.45, width: ts * 0.5, height: ts * 0.45 };
        if (overlaps(player, box)) on.hurt(wave.x);
        return !ends;
    });
}

/** on: { hurt(x), strike(), bounce(), shake(amount) }, from physics.js. */
export function updateGuardian(on) {
    const beast = gameState.guardian;
    if (!beast) return;
    moveWaves(on);
    if (beast.hits <= 0) return;
    const ts = TILE_SIZE;
    const dx = midX(player) - midX(beast);
    const anger = GUARDIAN_HITS - beast.hits;
    if (beast.timer > 0) beast.timer--;

    // Down
    beast.vy = Math.min(beast.vy + GRAVITY * ts, 0.25 * ts);
    const feet = beast.y + beast.height;
    const under = [beast.x + 4, midX(beast), beast.x + beast.width - 4];
    const lands = beast.vy > 0 && under.some((x) => solidAt(x, feet + beast.vy));
    if (lands) {
        beast.y = Math.floor((feet + beast.vy) / ts) * ts - beast.height;
        beast.vy = 0;
    } else beast.y += beast.vy;
    if (beast.y > (gameState.rows + 2) * ts) Object.assign(placeEntity(beast), { vy: 0 }); // back where it began

    let speed = 0;
    if (beast.mode === 'asleep') {
        if (Math.abs(dx) < 8 * ts && Math.abs(player.y + player.height - feet) < 4 * ts) {
            turnTo(beast, 'roar', 70);
            beast.dir = Math.sign(dx) || 1;
            sound.playBlast();
        }
    } else if (beast.mode === 'roar') {
        on.shake(3);
        if (!beast.timer) turnTo(beast, 'walk', 80);
    } else if (beast.mode === 'walk') {
        if (Math.abs(dx) > ts * 0.5) beast.dir = Math.sign(dx);
        speed = WALK + anger * 0.008;
        if (!beast.timer) {
            // Once cracked, it leaps every other time
            beast.turn = (beast.turn || 0) + 1;
            turnTo(beast, anger > 0 && beast.turn % 2 === 0 ? 'crouch' : 'warn', 45 - anger * 6);
        }
    } else if (beast.mode === 'warn') {
        if (!beast.timer) turnTo(beast, 'charge', 260);
    } else if (beast.mode === 'charge') {
        speed = 0.15 + anger * 0.02;
        if (!beast.timer) turnTo(beast, 'walk', 60);
    } else if (beast.mode === 'crouch') {
        if (!beast.timer) {
            turnTo(beast, 'leap', 0);
            beast.vy = -0.27 * ts;
            beast.dir = Math.sign(dx) || 1;
            beast.glide = Math.min(0.16, Math.abs(dx) / ts / 40);
        }
    } else if (beast.mode === 'leap') {
        speed = beast.glide;
        if (lands) {
            stamp(beast, on);
            turnTo(beast, 'walk', 90);
        }
    } else if (beast.mode === 'dazed' || beast.mode === 'hurt') {
        if (!beast.timer) turnTo(beast, beast.mode === 'hurt' ? 'roar' : 'walk', beast.mode === 'hurt' ? 40 : 70);
    }

    if (speed) {
        const step = beast.dir * speed * ts;
        const front = beast.dir > 0 ? beast.x + beast.width + step : beast.x + step;
        const heights = [0.06, 0.35, 0.65, 0.95].map((k) => beast.y + beast.height * k);
        // Chests, earth and oil pots are no wall to it
        if (beast.mode === 'charge') heights.forEach((y) => hitBlock(front, y, 'move', beast.dir));
        const wall = heights.some((y) => solidAt(front, y)) || front < 0 || front > gameState.levelWidth * ts;
        const edge = beast.mode !== 'leap' && !solidAt(front, beast.y + beast.height + 4);
        if (wall && beast.mode === 'charge') {
            on.shake(14);
            sound.playBlast();
            chips(front, beast.y + beast.height * 0.4, { char: '#' }, 16, 6);
            turnTo(beast, 'dazed', 170 - anger * 20);
        } else if (edge && beast.mode === 'charge') turnTo(beast, 'walk', 60);
        else if (!wall && !edge) beast.x += step;
    }
    beast.step = (beast.step || 0) + speed;

    // What touching it does
    if (beast.mode === 'hurt' || beast.mode === 'asleep' || !overlaps(player, beast, ts * 0.2)) return;
    const above = player.vy > 0 && player.y + player.height - player.vy <= beast.y + ts * 0.6;
    if (above) {
        if (isDazed()) on.strike();
        else sound.playLand();
        on.bounce();
    } else if (!isDazed()) on.hurt(midX(beast));
}
