// The tame elephant (a). Whoever lands on its back rides it: it breaks stone when it charges, tramples what
// is in its way, walks over spikes and holds a plate down by itself. It cannot climb, hang or jump twice.
import { sound } from './audio.js';
import { gameState, placeEntity, player, sizePlayer, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

const solidAt = (x, y) => isSolid(gameState.currentLevel.ground[Math.max(0, Math.floor(y / TILE_SIZE))]?.[Math.floor(x / TILE_SIZE)]);
const midX = (e) => e.x + e.width / 2;
const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

/** Gives the player a size to match, standing where the feet are. Returns false if there is no room for it. */
function resize(mount, feet, x) {
    const before = { mount: player.mount, x: player.x, y: player.y };
    player.mount = mount;
    sizePlayer();
    player.x = Math.max(0, x - player.width / 2);
    player.y = feet - player.height;
    const sides = [player.x + 1, player.x + player.width - 1];
    if (!sides.some((side) => [0.02, 0.5, 0.97].some((k) => solidAt(side, player.y + player.height * k)))) return true;
    Object.assign(player, before);
    sizePlayer();
    return false;
}

function getOn(elephant) {
    if (!resize(elephant, elephant.y + elephant.height, midX(elephant))) return;
    Object.assign(player, { vy: 0, dashTimer: 0, drillTimer: 0, pounding: false, climbing: false, rope: null, ride: null, squash: 0.2 });
    sound.playPower();
}

/** Off its back; it stays where it is. */
export function getOff() {
    const { mount } = player;
    if (!mount) return false;
    const feet = player.y + player.height;
    Object.assign(mount, { x: midX(player) - mount.width / 2, y: feet - mount.height, vy: 0, dir: player.facing, let: true });
    resize(null, feet, midX(player));
    player.dashTimer = 0;
    player.pounding = false;
    sound.playLand();
    return true;
}

export function updateElephants() {
    const ts = TILE_SIZE;
    for (const e of gameState.elephants) {
        if (player.mount === e) {
            e.x = midX(player) - e.width / 2;
            e.y = player.y + player.height - e.height;
            e.dir = player.facing;
            e.step = (e.step || 0) + Math.abs(player.vx) / ts;
            continue;
        }
        const feet = e.y + e.height;
        const sides = [midX(e) - 0.3 * ts, midX(e) + 0.3 * ts];
        const on = (y) => sides.some((x) => solidAt(x, y));
        if (on(feet + 1)) e.vy = 0;
        else {
            e.vy = Math.min(e.vy + 0.01375 * ts, 0.25 * ts);
            e.y += e.vy;
            if (on(e.y + e.height)) {
                e.y = Math.floor((e.y + e.height) / ts) * ts - e.height;
                e.vy = 0;
            }
            if (e.y > (gameState.rows + 2) * ts) placeEntity(e); // back where it began
        }
        const touching = overlaps(player, e);
        // Not at once again after getting off
        if (e.let) e.let = touching;
        else if (touching && !player.mount && !player.onGround && !player.climbing && player.vy > 0 && player.y + player.height < e.y + e.height * 0.7) getOn(e);
    }
}
