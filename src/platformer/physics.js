// One step of the game: movement, platforms, bugs, pick-ups and the chase.
// Runs 60 times a second whatever the screen's refresh rate (see gameLoop in controller.js).
// Speeds are in tiles per step, so the game plays the same at every window size.
import { sound } from './audio.js';
import { ALERT_ACTIONS, triggerAlert } from './alerts.js';
import {
    addDoubleJumpParticles, addPower, addTextParticle, burst, cameraTarget, extendInfiniteWorld, finishRun, formatNumber, gameState,
    getPlatformerText, loadLevel, placeEntity, player, resetPlayerToSpawn, saveTotalCoins, settlePlayer,
    showHint, TILE_SIZE, VIEW_ROWS
} from './model.js';
import { ABILITY_USES, hitBlock, throwAbility, updateBlasts } from './blasts.js';
import { isSolid, SCENERIES } from './tiles.js';

const COYOTE_STEPS = 8;
export const JUMP_BUFFER_STEPS = 8;
export const COMBO_STEPS = 150;
export const POWER_STEPS = { magnet: 600, rush: 330 };
const DASH_STEPS = 10;
const DRILL_STEPS = 55;
const MAX_LIVES = 5;
const COINS_PER_LIFE = 50;

const RUN = 0.09;          // 5.4 tiles a second
const JUMP = 0.22;
const DOUBLE_JUMP = 0.2;
const GRAVITY = JUMP / 16;
const FALL = 0.2;
const DASH = 0.3;
const DRILL = 0.12;
const POUND = 0.36;
const SPRING = 0.43;       // about six and a half tiles high

export const keys = { left: false, right: false, up: false, down: false };

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const shake = (amount) => { if (!reducedMotion()) gameState.shake = Math.max(gameState.shake, amount); };
const overlaps = (a, b, inset = 0) =>
    a.x + a.width > b.x + inset && a.x < b.x + b.width - inset &&
    a.y + a.height > b.y + inset && a.y < b.y + b.height - inset;
const midX = (e) => e.x + e.width / 2;
const midY = (e) => e.y + e.height / 2;

function charAt(x, y) {
    const row = gameState.currentLevel?.ground[Math.floor(y / TILE_SIZE)];
    return row && row[Math.floor(x / TILE_SIZE)];
}
const solidAt = (x, y) => isSolid(charAt(x, y));

// ----- Score -----

export const multiplier = () => Math.min(8, 1 + Math.floor(gameState.combo / 6));

function score(points, x, y, label) {
    const total = points * multiplier();
    gameState.score += total;
    if (x !== undefined) {
        const text = `+${formatNumber(total, gameState.lang)}`;
        addTextParticle(x, y, label ? `${text} ${label}` : text, '#fde68a', 15);
    }
}

function addCombo(amount) {
    gameState.combo += amount;
    gameState.comboTimer = COMBO_STEPS;
}

function addCoins(amount) {
    const before = Math.floor(gameState.runCoins / COINS_PER_LIFE);
    gameState.runCoins += amount;
    gameState.totalCoins += amount;
    saveTotalCoins();
    if (Math.floor(gameState.runCoins / COINS_PER_LIFE) > before && gameState.lives < MAX_LIVES) {
        gameState.lives++;
        sound.playPower();
        addTextParticle(midX(player), player.y - TILE_SIZE * 0.5, getPlatformerText('extraLife'), '#fb7185', 17);
    }
}

// ----- Harm -----

/** Takes a life, or the shield. Returns false when that ended the run. */
function hurt(reason, alert) {
    player.invulnerableTimer = 80;
    player.dashTimer = 0;
    player.pounding = false;
    gameState.combo = 0;
    shake(9);
    sound.playFall();
    if (gameState.power.shield) {
        gameState.power.shield = false;
        burst(midX(player), midY(player), '#67e8f9', 14, 5);
        addTextParticle(midX(player), player.y - 10, getPlatformerText('shieldBroke'), '#67e8f9', 16);
        return true;
    }
    gameState.lives--;
    gameState.gameOverReason = reason;
    triggerAlert(alert, { x: midX(player), y: Math.min(player.y, (gameState.rows - 1) * TILE_SIZE) - 12, lives: gameState.lives });
    if (gameState.lives > 0) {
        gameState.hitStop = 5;
        return true;
    }
    gameState.state = 'GAME_OVER';
    finishRun();
    return false;
}

const untouchable = () => player.invulnerableTimer > 0 || player.dashTimer > 0 || player.drillTimer > 0 || gameState.power.rush > 0;

function defeat(enemy) {
    enemy.dead = true;
    addCombo(3);
    gameState.kills++;
    addCoins(2);
    score(100, midX(enemy), enemy.y - 8, getPlatformerText('bugStomp'));
    sound.playKill(gameState.combo);
    burst(midX(enemy), midY(enemy), '#fbbf24', 12, 4);
    shake(4);
    gameState.hitStop = 3;
    // Dashes and jumps come back, so bugs can be chained in the air
    player.canDash = true;
    player.dashCooldown = 0;
    player.canDoubleJump = true;
    player.hasDoubleJumped = false;
    if (gameState.kills % 5 === 0) {
        const kinds = ['shield', 'magnet', 'rush', 'bomb', 'spear', 'drill'];
        addPower(kinds[Math.floor(Math.random() * kinds.length)], enemy.x / TILE_SIZE, enemy.y / TILE_SIZE - 1);
    }
}

/** Breaks what a move runs into, and scores it. dir: the way a barrel is kicked. */
function smash(x, y, force, dir) {
    const broke = hitBlock(x, y, force, dir);
    if (!broke) return null;
    shake(3);
    if (broke === 'X') {
        addCoins(1);
        score(50, x, y - TILE_SIZE * 0.5);
    }
    if (broke !== '#') addCombo(1);
    return broke;
}

// What blasts, falling blocks and thrown things do to bugs and the player
const effects = {
    blast(x, y, reach) {
        shake(12);
        for (const enemy of gameState.enemies) {
            if (!enemy.dead && Math.hypot(midX(enemy) - x, midY(enemy) - y) < reach + TILE_SIZE * 0.3) defeat(enemy);
        }
        const dx = midX(player) - x;
        const dy = midY(player) - y;
        const far = Math.hypot(dx, dy);
        if (far < TILE_SIZE * 1.1 && !untouchable()) {
            if (!hurt('BLAST', ALERT_ACTIONS.BLAST_HIT)) return;
        }
        // Further out, the blast throws the player: a way up for the brave
        if (far < reach + TILE_SIZE * 0.6 && player.drillTimer === 0) {
            jump(0.3);
            player.sprung = true;
            player.vx = (Math.sign(dx) || 1) * RUN * 1.6 * TILE_SIZE;
            player.canDoubleJump = true;
            player.hasDoubleJumped = false;
            player.canDash = true;
        }
    },
    crush(block) {
        for (const enemy of gameState.enemies) if (!enemy.dead && overlaps(enemy, block, 2)) defeat(enemy);
    },
    strike(thrown) {
        const struck = gameState.enemies.filter((e) => !e.dead && overlaps(e, thrown));
        if (thrown.kind === 'spear') struck.forEach(defeat);
        return struck.length > 0;
    }
};

// ----- Moves -----

export function startDash() {
    if (gameState.state !== 'PLAYING' || gameState.paused || !player.canDash || player.dashCooldown > 0) return;
    if (keys.left !== keys.right) player.facing = keys.left ? -1 : 1;
    player.dashTimer = DASH_STEPS;
    player.dashCooldown = 32;
    player.canDash = false;
    player.pounding = false;
    player.ride = null;
    sound.playDash();
}

/** Uses the ability in hand. */
export function useAbility() {
    const { ability } = gameState;
    if (gameState.state !== 'PLAYING' || gameState.paused || ability.uses <= 0 || player.drillTimer > 0) return;
    ability.uses--;
    if (ability.kind === 'drill') {
        player.drillTimer = DRILL_STEPS;
        player.dashTimer = 0;
        player.pounding = false;
    } else {
        throwAbility(ability.kind);
    }
    sound.playDash();
}

export function startPound() {
    if (gameState.state !== 'PLAYING' || gameState.paused || player.onGround || player.coyoteTime > 0 || player.pounding) return;
    player.pounding = true;
    player.dashTimer = 0;
    player.vx = 0;
    player.vy = POUND * TILE_SIZE;
    sound.playDash();
}

function jump(power) {
    player.vy = -power * TILE_SIZE;
    player.onGround = false;
    player.ride = null;
    player.coyoteTime = 0;
    player.jumpBuffer = 0;
    player.squash = -0.22;
}

function land(speed) {
    player.onGround = true;
    player.canDoubleJump = true;
    player.hasDoubleJumped = false;
    player.canDash = true;
    if (speed > 0.1 * TILE_SIZE) {
        player.squash = 0.25;
        sound.playLand();
    }
    if (!player.pounding) return;
    // The shockwave of a ground pound; a jump right after it goes higher
    player.pounding = false;
    player.poundBoost = 14;
    shake(8);
    burst(midX(player), player.y + player.height, '#fcd34d', 16, 6);
    for (const enemy of gameState.enemies) {
        const near = Math.abs(midX(enemy) - midX(player)) < 2.3 * TILE_SIZE;
        if (!enemy.dead && near && Math.abs(enemy.y - player.y) < 1.2 * TILE_SIZE) defeat(enemy);
    }
}

function movePlatforms() {
    const time = gameState.levelFrames;
    for (const p of gameState.platforms) {
        const { x, y } = p;
        if (p.box === 'sideways') p.x = (p.c - 1 + 2.2 * Math.sin(time / 55)) * TILE_SIZE;
        else if (p.box === 'lift') p.y = (p.r + 2.5 * Math.sin(time / 60)) * TILE_SIZE;
        else if (p.box === 'crumble') {
            if (p.gone > 0 && --p.gone === 0) placeEntity(p);
            else if (p.timer > 0 && --p.timer === 0) {
                p.gone = 200;
                burst(midX(p), p.y, '#d6a15c', 5, 2);
            }
        }
        p.dx = p.x - x;
        p.dy = p.y - y;
    }
}

function movePlayer() {
    const ts = TILE_SIZE;
    const rush = gameState.power.rush > 0;
    const maxSpeed = RUN * ts * (rush ? 1.35 : 1);

    // Carried by the platform underfoot
    if (player.ride) {
        const { dx } = player.ride;
        const front = dx > 0 ? player.x + player.width + dx : player.x + dx;
        if (!solidAt(front, midY(player))) player.x += dx;
        player.y = player.ride.y - player.height;
    }

    if (player.dashCooldown > 0) player.dashCooldown--;
    if (player.drillTimer > 0) player.drillTimer--;
    const drilling = player.drillTimer > 0;
    if (player.poundBoost > 0) player.poundBoost--;
    player.squash *= 0.85;

    const push = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (push && player.dashTimer === 0) player.facing = push;
    if (player.pounding) {
        player.vx = 0;
    } else if (Math.abs(player.vx) > maxSpeed && push === Math.sign(player.vx)) {
        // Speed from a dash or a wall kick is kept in the air
        player.vx *= player.onGround ? 0.9 : 0.985;
    } else if (push) {
        player.vx = Math.max(-maxSpeed * 1.6, Math.min(maxSpeed * 1.6, player.vx + push * maxSpeed * 0.18));
        if (Math.abs(player.vx) > maxSpeed && push === Math.sign(player.vx)) player.vx = push * maxSpeed;
    } else {
        player.vx *= 0.82;
        if (Math.abs(player.vx) < 0.05) player.vx = 0;
    }

    if (player.onGround) player.coyoteTime = COYOTE_STEPS;
    else if (player.coyoteTime > 0) player.coyoteTime--;

    if (player.jumpBuffer > 0) {
        player.jumpBuffer--;
        if (player.coyoteTime > 0) {
            const boosted = player.poundBoost > 0;
            if (player.dashTimer > 0) {
                // Jumping out of a dash carries its speed
                player.vx = player.facing * maxSpeed * 1.6;
                player.dashTimer = 0;
            }
            jump(boosted ? JUMP * 1.35 : JUMP);
            sound.playJump();
        } else if (player.wallDir) {
            player.vx = -player.wallDir * maxSpeed * 1.35;
            jump(JUMP * 0.95);
            player.facing = -player.wallDir;
            player.canDoubleJump = true;
            player.hasDoubleJumped = false;
            player.canDash = true;
            player.pounding = false;
            sound.playJump();
            burst(player.wallDir < 0 ? player.x : player.x + player.width, midY(player), '#cbd5e1', 6, 2.5);
        } else if (player.canDoubleJump) {
            jump(DOUBLE_JUMP);
            player.pounding = false;
            player.dashTimer = 0;
            player.canDoubleJump = false;
            player.hasDoubleJumped = true;
            addDoubleJumpParticles(midX(player), player.y + player.height);
            sound.playDoubleJump();
        }
    }

    if (player.dashTimer > 0) {
        player.dashTimer--;
        player.vx = player.facing * DASH * ts;
        player.vy = 0;
        if (player.dashTimer === 0) player.vx = player.facing * maxSpeed * 1.25;
    } else {
        // The drill pulls forward; holding down turns it into the ground
        if (drilling) player.vx = keys.down ? 0 : player.facing * DRILL * ts;
        // Letting go early makes a shorter hop, except off a spring
        if (!keys.up && player.vy < -0.025 * ts && !player.sprung) player.vy += GRAVITY * ts * 1.2;
        player.vy += GRAVITY * ts;
        if (player.vy >= 0) player.sprung = false;
        if (!player.pounding) player.vy = Math.min(player.vy, FALL * ts);
    }

    if ((player.dashTimer > 0 || rush) && gameState.levelFrames % 2 === 0) {
        gameState.particles.push({
            type: 'ghost', x: player.x, y: player.y, w: player.width, h: player.height, vx: 0, vy: 0,
            alpha: 0.5, decay: 0.05, color: rush ? '#fde047' : '#67e8f9'
        });
    }

    // Sideways
    if (player.vx !== 0) {
        const nextX = player.x + player.vx;
        const front = player.vx > 0 ? nextX + player.width : nextX;
        const probes = [player.y + 2, midY(player), player.y + player.height - 2];
        if (drilling) probes.forEach((y) => smash(front, y, 'dig', player.facing));
        else if (player.dashTimer > 0 || rush) probes.forEach((y) => smash(front, y, 'move', player.facing));
        if (probes.some((y) => solidAt(front, y))) {
            const col = Math.floor(front / ts);
            player.x = player.vx > 0 ? col * ts - player.width - 0.01 : (col + 1) * ts + 0.01;
            player.vx = 0;
            player.dashTimer = 0;
        } else {
            player.x = nextX;
        }
    }
    if (player.x < 0) player.x = 0;

    // Up and down
    const feet = player.y + player.height;
    const fallSpeed = player.vy;
    const nextY = player.y + player.vy;
    player.onGround = false;
    player.ride = null;
    const left = player.x + 3;
    const right = player.x + player.width - 3;

    if (player.vy >= 0) {
        const nextFeet = nextY + player.height;
        if (drilling && keys.down) [left, right].forEach((x) => smash(x, nextFeet, 'dig', 0));
        if (player.pounding && [left, right].map((x) => smash(x, nextFeet, 'move', 0)).includes('O')) {
            // Off a barrel before it goes
            player.pounding = false;
            jump(0.3);
            player.sprung = true;
            return;
        }
        const platform = gameState.platforms.find((p) =>
            !p.gone && right > p.x && left < p.x + p.width && feet <= p.y + Math.abs(p.dy) + 2 && nextFeet >= p.y);
        if (solidAt(left, nextFeet) || solidAt(right, nextFeet)) {
            player.y = Math.floor(nextFeet / ts) * ts - player.height;
            player.vy = 0;
            land(fallSpeed);
        } else if (platform) {
            player.y = platform.y - player.height;
            player.vy = 0;
            player.ride = platform;
            if (platform.box === 'crumble' && !platform.timer) platform.timer = 24;
            land(fallSpeed);
        } else {
            player.y = nextY;
        }
    } else {
        const hitLeft = solidAt(left, nextY);
        const hitRight = solidAt(right, nextY);
        const slip = ts * 0.28;
        if (hitLeft && !hitRight && !solidAt(left + slip, nextY) && !solidAt(right + slip, player.y)) {
            player.x += slip; // clipped a corner: slide round it instead of stopping
            player.y = nextY;
        } else if (hitRight && !hitLeft && !solidAt(right - slip, nextY) && !solidAt(left - slip, player.y)) {
            player.x -= slip;
            player.y = nextY;
        } else if (hitLeft || hitRight) {
            player.y = (Math.floor(nextY / ts) + 1) * ts;
            player.vy = 0;
        } else {
            player.y = nextY;
        }
    }

    // Walls at least two tiles high can be slid down and kicked off
    player.wallDir = 0;
    player.isWallSliding = false;
    if (!player.onGround && player.dashTimer === 0 && push) {
        const side = push < 0 ? player.x - 2 : player.x + player.width + 2;
        if (solidAt(side, player.y + 4) && solidAt(side, player.y + player.height - 4) && solidAt(side, player.y - ts * 0.6)) {
            player.wallDir = push;
            if (player.vy > 0 && !player.pounding) {
                player.isWallSliding = true;
                player.vy = Math.min(player.vy, FALL * ts * 0.32);
                if (Math.random() < 0.25) {
                    gameState.particles.push({
                        x: side, y: midY(player), vx: -push * Math.random(), vy: -Math.random() * 1.5,
                        color: '#cbd5e1', size: 3, alpha: 0.8, decay: 0.08
                    });
                }
            }
        }
    }
}

// ----- What the player touches -----

function touchPieces() {
    const ts = TILE_SIZE;

    for (const spring of gameState.springs) {
        if (spring.push > 0) spring.push--;
        if (player.vy >= 0 && overlaps(player, spring)) {
            const high = player.pounding ? 1.15 : 1;
            player.pounding = false;
            player.dashTimer = 0;
            jump(SPRING * high);
            player.sprung = true;
            player.canDoubleJump = true;
            player.hasDoubleJumped = false;
            player.canDash = true;
            spring.push = 14;
            sound.playSpring();
        }
    }

    // Forgiving: only the inner part of the spikes hurts
    if (player.invulnerableTimer === 0 && gameState.power.rush === 0) {
        if (gameState.spikes.some((s) => overlaps(player, s, ts * 0.18))) {
            if (!hurt('SPIKES', ALERT_ACTIONS.SPIKE_HIT)) return;
            player.vy = -JUMP * ts;
        }
    }

    const reach = ts * (gameState.power.magnet > 0 ? 6 : 2.2);
    for (const coin of gameState.coinsInLevel) {
        if (coin.collected || Math.abs(coin.x - player.x) > reach + ts) continue;
        const dx = midX(player) - midX(coin);
        const dy = midY(player) - midY(coin);
        const dist = Math.hypot(dx, dy);
        // Buried coins have to be dug out
const buried = solidAt((coin.c + 0.5) * ts, (coin.r + 0.5) * ts);
        coin.isMagnetized = dist < reach && dist > 0 && !buried;
        if (coin.isMagnetized) {
            const pull = Math.min(dist, ts * (gameState.power.magnet > 0 ? 0.28 : 0.13));
            coin.x += (dx / dist) * pull;
            coin.y += (dy / dist) * pull;
        }
        if (overlaps(player, coin)) {
            coin.collected = true;
            addCombo(1);
            addCoins(1);
            score(10);
            sound.playCoin(gameState.combo);
            burst(midX(coin), midY(coin), '#fde047', 5, 2);
        }
    }
    gameState.coinsInLevel = gameState.coinsInLevel.filter((coin) => !coin.collected);

    for (const item of gameState.items) {
        item.age = (item.age || 0) + 1;
        if (item.taken || !overlaps(player, item) || (item.kind !== 'gem' && item.kind !== 'checkpoint' && item.age < 15)) continue;
        if (item.kind === 'checkpoint') {
            if (item.reached) continue;
            item.reached = true;
            gameState.spawn = { x: item.c, y: item.r };
            sound.playMilestone();
            addTextParticle(midX(item), item.y - 14, getPlatformerText('checkpoint'), '#86efac', 16);
            continue;
        }
        item.taken = true;
        burst(midX(item), midY(item), '#e9d5ff', 14, 4);
        sound.playPower();
        if (item.kind === 'gem') {
            gameState.gems++;
            addCombo(3);
            score(500, midX(item), item.y, getPlatformerText('gem'));
            continue;
        }
        if (ABILITY_USES[item.kind]) {
            const held = gameState.ability.kind === item.kind ? gameState.ability.uses : 0;
            gameState.ability = { kind: item.kind, uses: Math.min(9, held + ABILITY_USES[item.kind]) };
        } else if (item.kind === 'shield') gameState.power.shield = true;
        else gameState.power[item.kind] = POWER_STEPS[item.kind];
        score(50);
        addTextParticle(midX(player), player.y - ts * 0.6, getPlatformerText(item.kind), '#c4b5fd', 18);
    }
    gameState.items = gameState.items.filter((item) => !item.taken);
}

function moveEnemy(enemy) {
    const ts = TILE_SIZE;
    if (enemy.kind === 'flyer') {
        enemy.timer++;
        enemy.x += enemy.dir * enemy.speed * ts;
        if (enemy.x < enemy.minX || enemy.x > enemy.maxX) enemy.dir = enemy.x < enemy.minX ? 1 : -1;
        enemy.y = enemy.baseY - ts * (1 + 0.8 * Math.sin(enemy.timer / 32));
        return;
    }

    enemy.vy = Math.min(enemy.vy + GRAVITY * ts, FALL * ts);
    const nextBottom = enemy.y + enemy.vy + enemy.height;
    if (enemy.vy > 0 && solidAt(midX(enemy), nextBottom)) {
        enemy.y = Math.floor(nextBottom / ts) * ts - enemy.height;
        enemy.vy = 0;
        enemy.onGround = true;
    } else {
        enemy.y += enemy.vy;
        enemy.onGround = false;
    }

    // Chargers stop, warn, then run at the player. charge: >60 warning, 1-60 running, <0 resting
    let { speed } = enemy;
    if (enemy.kind === 'charger') {
        const dx = midX(player) - midX(enemy);
        if (enemy.charge === 0 && Math.abs(dx) < 7 * ts && Math.abs(player.y - enemy.y) < 1.5 * ts) {
            enemy.charge = 90;
            enemy.dir = Math.sign(dx) || 1;
        } else if (enemy.charge > 0 && --enemy.charge === 0) {
            enemy.charge = -70;
        } else if (enemy.charge < 0) {
            enemy.charge++;
        }
        if (enemy.charge > 60) speed = 0;
        else if (enemy.charge > 0) speed = 0.1;
    }

    const step = enemy.dir * speed * ts;
    const front = enemy.dir > 0 ? enemy.x + enemy.width + step + 1 : enemy.x + step - 1;
    const edge = enemy.onGround && !solidAt(front, enemy.y + enemy.height + 4);
    if (solidAt(front, midY(enemy)) || edge) {
        if (enemy.charge > 0 && enemy.charge <= 60) enemy.charge = -70;
        enemy.dir = -enemy.dir;
    } else {
        enemy.x += step;
    }
    if (enemy.charge) {
        // It patrols wherever the charge took it
        enemy.minX = enemy.x - 2 * ts;
        enemy.maxX = enemy.x + 2 * ts;
    } else if (enemy.x < enemy.minX) enemy.dir = 1;
    else if (enemy.x > enemy.maxX) enemy.dir = -1;

    if (enemy.isHopper && enemy.onGround && ++enemy.timer > (Math.abs(player.x - enemy.x) < 3 * ts ? 50 : 100)) {
        enemy.vy = -0.13 * ts;
        enemy.timer = 0;
    }
}

function updateEnemies() {
    const ts = TILE_SIZE;
    for (const enemy of gameState.enemies) {
        // Bugs far away wait for the player
        if (enemy.dead || Math.abs(enemy.x - player.x) > 40 * ts) continue;
        moveEnemy(enemy);
        if (enemy.y > (gameState.rows + 2) * ts) enemy.dead = true; // down a hole
        if (!overlaps(player, enemy, ts * 0.08)) continue;

        if (player.dashTimer > 0 || player.drillTimer > 0 || gameState.power.rush > 0) {
            defeat(enemy);
            continue;
        }
        const above = player.vy > 0 && player.y + player.height - player.vy <= enemy.y + ts * 0.4;
        if (above && (enemy.kind !== 'spiky' || player.pounding)) {
            defeat(enemy);
            player.pounding = false;
            jump(keys.up ? 0.26 : 0.2);
            player.jumpBuffer = 0;
        } else if (!untouchable()) {
            if (!hurt(enemy.kind === 'spiky' && above ? 'SPIKES' : 'ENEMY', ALERT_ACTIONS.ENEMY_HIT)) return;
            player.vy = -0.15 * ts;
            player.vx = (player.x < enemy.x ? -1 : 1) * RUN * 1.4 * ts;
        }
    }
    gameState.enemies = gameState.enemies.filter((e) => !e.dead);
}

/** The collapse that eats the world behind the player. */
function updateWall() {
    const { wall } = gameState;
    if (!wall) return;
    if (wall.delay > 0) {
        wall.delay--;
        return;
    }
    const at = player.x / TILE_SIZE;
    const max = gameState.isInfinite ? Math.min(4.9, wall.max + 0.25 * (gameState.infiniteStage - 1)) : wall.max;
    // Never so far back that it stops mattering, never past the player
    wall.x = Math.min(at + 0.3, Math.max(wall.x + max / 60, at - 20));
    if (wall.x >= at && !untouchable()) {
        if (!hurt('WALL', ALERT_ACTIONS.WALL_HIT)) return;
        wall.x = at - 13;
        wall.delay = 60;
        // Caught in a dead end under the ground: carry on from the surface
        if (gameState.isInfinite && player.y > VIEW_ROWS * TILE_SIZE) backToSurface();
        player.vx = RUN * 1.5 * TILE_SIZE;
        player.vy = -JUMP * TILE_SIZE;
    }
}

function touchFlags() {
    for (const flag of gameState.flags) {
        const reached = player.x + player.width > flag.x + 4 && player.x < flag.x + flag.width &&
            player.y + player.height > flag.y - TILE_SIZE && player.y < flag.y + flag.height;
        if (flag.triggered || !reached) continue;
        flag.triggered = true;
        burst(midX(flag), flag.y, '#86efac', 20, 6);

        if (gameState.isInfinite) {
            sound.playMilestone();
            addCoins(5);
            score(250 * flag.stage, midX(flag), flag.y - TILE_SIZE);
            const restoredHeart = gameState.lives < 3;
            if (restoredHeart) gameState.lives++;
            gameState.infiniteStage = flag.stage + 1;
            gameState.maxStage = Math.max(gameState.maxStage, gameState.infiniteStage);
            gameState.scenery = SCENERIES[flag.stage % SCENERIES.length];
            triggerAlert(ALERT_ACTIONS.STAGE_CLEARED, { x: flag.x, y: flag.y - 20, stage: flag.stage, restoredHeart });
            if (flag.stage < 4) showHint(`stageHint${flag.stage + 1}`);
            continue;
        }

        // Quick finishes are worth more
        const seconds = gameState.levelFrames / 60;
        score(500 + Math.max(0, Math.round((gameState.levelWidth * 0.6 - seconds) * 20)));
        const nextIdx = gameState.currentLevelIdx + 1;
        const next = gameState.levels[nextIdx];
        if (next) {
            sound.playMilestone();
            loadLevel(nextIdx);
            triggerAlert(ALERT_ACTIONS.LEVEL_CLEARED, {
                levelNum: nextIdx,
                nextLevelName: next.name || getPlatformerText('levelNumber', { n: nextIdx + 1 })
            });
        } else {
            gameState.state = 'WIN';
            addCoins(10);
            finishRun();
            sound.playVictory();
            triggerAlert(ALERT_ACTIONS.GAME_WIN, { x: flag.x, y: flag.y - 20 });
        }
        return;
    }
}

/** To the nearest ground behind the player: out of a pit, or up from under the ground. */
function backToSurface() {
    const { ground } = gameState.currentLevel;
    let col = Math.max(1, Math.floor(player.x / TILE_SIZE));
    while (col > 1 && !isSolid(ground[VIEW_ROWS - 1][col])) col--;
    col = Math.max(1, col - 1);
    const row = Math.max(1, ground.findIndex((line) => isSolid(line[col])));
    settlePlayer();
    player.x = col * TILE_SIZE + 2;
    player.y = row * TILE_SIZE - player.height;
}

function checkFall() {
    if (player.y <= gameState.rows * TILE_SIZE + 16) return;
    if (!hurt('PIT', ALERT_ACTIONS.FALL_CHASM)) return;
    if (!gameState.isInfinite) {
        resetPlayerToSpawn();
    } else {
        backToSurface();
    }
    player.invulnerableTimer = 90;
    if (gameState.wall) {
        gameState.wall.x = Math.min(gameState.wall.x, player.x / TILE_SIZE - 12);
        gameState.wall.delay = 60;
    }
}

function updateParticles() {
    for (const p of gameState.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay || 0.04;
    }
    gameState.particles = gameState.particles.filter((p) => p.alpha > 0);
}

function updateTimers() {
    gameState.levelFrames++;
    if (player.invulnerableTimer > 0) player.invulnerableTimer--;
    if (gameState.power.magnet > 0) gameState.power.magnet--;
    if (gameState.power.rush > 0) gameState.power.rush--;
    if (gameState.comboTimer > 0 && --gameState.comboTimer === 0) gameState.combo = 0;
    if (gameState.milestoneBanner && --gameState.milestoneBanner.timer <= 0) gameState.milestoneBanner = null;
    if (gameState.hint && --gameState.hint.timer <= 0) gameState.hint = null;
}

function celebrate(viewportWidth) {
    if (Math.random() < 0.35) {
        const colors = ['#fbbf24', '#22c55e', '#38bdf8', '#f43f5e', '#a855f7', '#f59e0b'];
        gameState.particles.push({
            type: 'confetti', x: Math.random() * viewportWidth, y: -10, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3.5,
            color: colors[Math.floor(Math.random() * colors.length)], size: 4 + Math.random() * 4, alpha: 1, decay: 0.007
        });
    }
    updateParticles();
}

export function updatePhysics(viewportWidth) {
    gameState.shake *= 0.86;
    if (gameState.state === 'WIN' || gameState.state === 'GAME_OVER') gameState.endTimer++;
    if (gameState.state === 'WIN') celebrate(viewportWidth);
    if (gameState.state === 'GAME_OVER') updateParticles();
    if (gameState.state !== 'PLAYING' || gameState.paused) return;

    // A few still frames give hits their weight
    if (gameState.hitStop > 0) {
        gameState.hitStop--;
        return;
    }

    updateTimers();
    updateParticles();
    movePlatforms();
    movePlayer();
    const level = gameState.currentLevel;
    for (const step of [touchPieces, () => updateBlasts(effects), updateEnemies, updateWall, checkFall, touchFlags]) {
        step();
        // The run ended, or the next level has been loaded
        if (gameState.state !== 'PLAYING' || gameState.currentLevel !== level) return;
    }

    // The camera looks a little ahead
    const maxCameraX = Math.max(0, gameState.levelWidth * TILE_SIZE - viewportWidth);
    const target = Math.max(0, Math.min(player.x - viewportWidth * 0.36, maxCameraX));
    gameState.cameraX += (target - gameState.cameraX) * 0.18;
    gameState.cameraY += (cameraTarget() - gameState.cameraY) * 0.14;

    if (gameState.isInfinite) {
        const distance = Math.max(0, Math.floor(player.x / TILE_SIZE));
        if (distance > gameState.maxDistance) {
            gameState.score += (distance - gameState.maxDistance) * 5;
            gameState.maxDistance = distance;
        }
        if (player.x > (gameState.levelWidth - 60) * TILE_SIZE) extendInfiniteWorld();
    }

    sound.tickMusic(gameState.isInfinite ? gameState.infiniteStage : gameState.currentLevelIdx + 1);
}
