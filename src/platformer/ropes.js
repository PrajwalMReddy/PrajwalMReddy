// Ropes (~): tied at two ends, they sag in the middle. Whoever falls onto one hangs on and slides down it,
// faster the steeper it is, and goes feet first through whatever is in the way.
import { sound } from './audio.js';
import { gameState, player, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

const LONGEST = 40; // columns
const HANDS = -0.15; // tiles from the top of the head down to the hands: they are over it
const MOST = 0.2; // tiles a step
export const KICK = 0.09; // this fast, a slide beats what it meets

const solidAt = (x, y) => isSolid(gameState.currentLevel.ground[Math.max(0, Math.floor(y / TILE_SIZE))]?.[Math.floor(x / TILE_SIZE)]);

/** Ties each end to the nearest free one on its right. ends: [{ c, r }]; returns [{ a, b }], in cells. */
export function tieRopes(ends) {
    const left = [...ends].sort((p, q) => p.c - q.c);
    const ropes = [];
    while (left.length) {
        const a = left.shift();
        const far = (e) => Math.hypot(e.c - a.c, e.r - a.r);
        const near = left.filter((e) => e.c > a.c && e.c - a.c <= LONGEST).sort((p, q) => far(p) - far(q))[0];
        if (!near) continue;
        left.splice(left.indexOf(near), 1);
        ropes.push({ a, b: near });
    }
    return ropes;
}

/** Where a rope is above column x (in tiles), and how steep it is there. */
export function ropeAt({ a, b }, x) {
    const long = b.c - a.c;
    const t = (x - a.c - 0.5) / long;
    const sag = long * 0.07;
    return { y: a.r + 0.5 + (b.r - a.r) * t + sag * 4 * t * (1 - t), slope: (b.r - a.r + sag * 4 * (1 - 2 * t)) / long, t };
}

const midX = () => player.x + player.width / 2;

export function leaveRope() {
    if (!player.rope) return;
    player.rope = null;
    player.ropeRest = 22; // not straight back onto it
}

/** One step on a rope, or onto one. Returns whether that is all there is to this step. */
export function slide(push, down) {
    const ts = TILE_SIZE;
    if (player.ropeRest > 0) player.ropeRest--;
    if (!player.rope) {
        if (player.ropeRest > 0 || player.onGround || player.climbing || player.pounding || player.mount || down || gameState.load?.held || player.vy < -0.02 * ts) return false;
        const x = midX() / ts;
        const hands = player.y / ts + HANDS;
        const reach = Math.max(0.3, player.vy / ts + 0.12);
        const rope = gameState.ropes.find((r) => x > r.a.c + 0.6 && x < r.b.c + 0.4 && Math.abs(ropeAt(r, x).y - hands) < reach);
        if (!rope) return false;
        const y = ropeAt(rope, x).y - HANDS;
        // Only where the whole body has room
        if ([0.05, 0.5, 0.9].some((k) => [2, player.width - 2].some((side) => solidAt(player.x + side, y * ts + player.height * k)))) return false;
        Object.assign(player, { rope, dashTimer: 0, dashCooldown: 0, canDash: true, canDoubleJump: true, hasDoubleJumped: false, ride: null, wallDir: 0, isWallSliding: false });
        sound.playLand();
    }
    const { rope } = player;
    if (player.dashTimer > 0) {
        leaveRope();
        return false;
    }
    const { slope } = ropeAt(rope, midX() / ts);
    player.vx += slope * 0.008 * ts;
    // Hand over hand, where it is too flat to slide
    if (push && push * player.vx < 0.06 * ts) player.vx += push * 0.006 * ts;
    else if (!push) player.vx *= 0.99;
    player.vx = Math.max(-MOST * ts, Math.min(MOST * ts, player.vx));
    if (Math.abs(player.vx) > 0.01 * ts) player.facing = Math.sign(player.vx);

    const nextX = player.x + player.vx;
    const at = (nextX + player.width / 2) / ts;
    const nextY = (ropeAt(rope, at).y - HANDS) * ts;
    const front = player.vx > 0 ? nextX + player.width : nextX;
    const hit = [0.05, 0.5, 0.95].some((k) => solidAt(front, nextY + player.height * k));
    if (hit) player.vx = 0;
    if (hit || at < rope.a.c + 0.55 || at > rope.b.c + 0.45) {
        leaveRope();
        return false;
    }
    player.x = nextX;
    player.y = nextY;
    player.vy = 0;
    player.onGround = false;
    player.coyoteTime = 0;
    return true;
}
