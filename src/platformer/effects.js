// What flies about when things happen: chips, sparks, fire that turns to smoke, and beaten bugs.
// Sizes are dots (16 to a block), places and speeds are in the world's own units.
import { gameState, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

const MOST = 500;
const speedOf = (v) => (v * TILE_SIZE) / 40;
const add = (p) => { if (gameState.particles.length < MOST) gameState.particles.push(p); };
const between = (a, b) => a + Math.random() * (b - a);

/** Pieces of a block (char) or of a bug (kind). */
export function chips(x, y, what, count = 8, speed = 5) {
    for (let i = 0; i < count; i++) {
        add({
            type: 'chip', ...what, x: x + between(-0.35, 0.35) * TILE_SIZE, y: y + between(-0.35, 0.35) * TILE_SIZE,
            vx: speedOf(between(-speed, speed)), vy: speedOf(between(-speed * 1.6, speed * 0.3)), heavy: true,
            size: Math.random() < 0.15 ? 4 : Math.random() < 0.4 ? 3 : 2, pick: Math.floor(Math.random() * 12), age: 0, life: between(40, 80)
        });
    }
}

function fire(x, y, size, delay = 0, rise = 0.5) {
    add({ type: 'fire', x, y, vx: speedOf(between(-0.4, 0.4)), vy: -speedOf(between(rise * 0.5, rise)), size, age: -delay, life: between(34, 56) });
}

/** A blast: a pile of fireballs, arms of fire that curl away, and sparks. */
export function blastCloud(x, y, reach) {
    add({ type: 'flash', x, y, vx: 0, vy: 0, size: (reach / TILE_SIZE) * 13, age: 0, life: 6 });
    for (let i = 0; i < 30; i++) {
        const angle = Math.random() * Math.PI * 2;
        const far = Math.sqrt(Math.random()) * reach * 0.72;
        fire(x + Math.cos(angle) * far, y + Math.sin(angle) * far, between(4, 10), Math.floor((far / reach) * 12));
    }
    for (let i = 0; i < 4; i++) {
        const angle = -Math.PI * between(0.08, 0.92);
        add({ type: 'arm', x, y, vx: speedOf(Math.cos(angle) * between(5, 9)), vy: speedOf(Math.sin(angle) * between(5, 9)), heavy: true, size: 3, age: 0, life: between(18, 30) });
    }
    for (let i = 0; i < 26; i++) {
        const angle = Math.random() * Math.PI * 2;
        add({ type: 'spark', x, y, vx: speedOf(Math.cos(angle) * between(3, 13)), vy: speedOf(Math.sin(angle) * between(3, 13)), heavy: true, size: 1, age: 0, life: between(18, 46) });
    }
}

/** A beaten bug spins off the screen. */
export function flingBug(enemy, push) {
    const x = enemy.x + enemy.width / 2;
    const y = enemy.y + enemy.height / 2;
    add({ type: 'body', kind: enemy.kind, x, y, vx: speedOf(push * between(3, 6)), vy: speedOf(between(-9, -6)), heavy: true, turn: Math.sign(push) || 1, age: 0, life: 70 });
    chips(x, y, { bug: enemy.kind }, 14, 5);
}

/** A puff of dust at the feet. */
export function dust(x, y, count = 4, push = 0) {
    for (let i = 0; i < count; i++) {
        add({ type: 'dust', x, y, vx: speedOf(push + between(-1.6, 1.6)), vy: -speedOf(between(0.1, 0.9)), size: between(1.5, 3), age: 0, life: between(14, 26) });
    }
}

export function updateParticles() {
    const ground = gameState.currentLevel?.ground;
    const solid = (x, y) => ground && isSolid(ground[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)]);
    for (const p of [...gameState.particles]) {
        if (p.life) {
            p.age++;
            if (p.age < 0) continue;
            if (p.heavy) p.vy = Math.min(p.vy + speedOf(0.42), speedOf(14));
            // Chips come to rest on the ground
            if (p.type === 'chip' && p.vy > 0 && solid(p.x, p.y + p.vy)) {
                p.vy *= -0.35;
                p.vx *= 0.5;
                if (Math.abs(p.vy) < speedOf(0.6)) p.vy = 0;
            }
            if (p.type === 'spark' && solid(p.x, p.y)) p.age = p.life;
            if (p.type === 'arm' && p.age % 2 === 0) fire(p.x, p.y, between(2, 4.5) * (1 - (p.age / p.life) * 0.5), 0, 0.2);
        } else {
            p.alpha -= p.decay || 0.04;
        }
        p.x += p.vx;
        p.y += p.vy;
    }
    gameState.particles = gameState.particles.filter((p) => (p.life ? p.age < p.life : p.alpha > 0));
}
