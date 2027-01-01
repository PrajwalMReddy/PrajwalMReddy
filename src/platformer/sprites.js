// The hero, the stone beasts and the pieces of a level, as pixel art. Coordinates are dots, 16 to a block;
// `at` turns a place in the world into them (view.js).
import { gameState, player, TILE_SIZE } from './model.js';
import { LAMP_STEPS, missing } from './objectives.js';
import { ART, ball, flat, glow, hash, outline, shape, sprite, spriteOf } from './pixels.js';

const INK = '#0d0c12';
const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};
const tick = (every, frames) => Math.floor(gameState.levelFrames / every) % frames;

// ----- Signs: what is carried, picked up and counted -----

const C = {
    k: INK, w: '#ffffff', s: '#c9d2dc', d: '#77828e', r: '#e0281e', R: '#8f1512', y: '#ffd23c', o: '#f28c1c',
    g: '#4f5a3a', G: '#7f9152', b: '#7a4a24', B: '#b98148', c: '#4fd0ee', C: '#1f7fa8', p: '#b45cf0', P: '#6a2a9c', l: '#ecc9ff',
    E: '#ecd291', u: '#d98a52', U: '#8a4520', t: '#c4502c', T: '#862d18', n: '#f08a5c', a: '#e0b455', A: '#8a5f1e', m: '#4a4652', M: '#7c7686'
};
const SIGNS = {
    bomb: ['...ky....', '..kyok...', '..kyyk...', '.kkaakk..', '.kttttk..', 'knttttTk.', 'kntttTTk.', '.kttTTk..', '..kkkk...'],
    spear: ['..........kk..', 'kkkkkkkkkkksk.', 'BBBBBBBBBkswsk', 'kkkkkkkkkkksk.', '..........kk..'],
    drill: ['.kk........', 'kbBkkkkk...', 'kbBksssskk.', 'kbBkwwwwssk', 'kbBkddddkk.', 'kbBkkkkk...', '.kk........'],
    shield: ['...kkkk...', '.kkaaaakk.', '.kaRRRRak.', 'kaRRaaRRak', 'kaRaaaaRak', 'kaRaaaaRAk', 'kaRRaaRRAk', '.kaRRRRAk.', '.kkAAAAkk.', '...kkkk...'],
    magnet: ['..kkkkk...', '.kMMmmmk..', 'kMwMmmmmk.', 'kMMmmmkmk.', 'kmmkmmmmk.', 'kmmmmmkkyk', '.kmkkmmkyk', '..kyykk.k.', '...kk.....'],
    rush: ['....kkkk', '...kyyk.', '..kyyk..', '.kyyyykk', '.kkkyyyk', '...kyyk.', '..kyyk..', '..kyk...', '..kk....'],
    leaves: ['kkkkkkkkkkkk', 'kEEEEEEEEEEk', 'kEbbEbEbbbEk', 'kEbEbbbEbbEk', 'kEEEEEEEEEEk', 'kkkkkkkkkkkk'],
    lamps: ['....k.....', '...kyk....', '...kyok...', '....kk.kk.', 'kkkkkkkBbk', 'kBBBBBBBbk', '.kbbbbbbk.', '..kkkkkk..'],
    load: ['...kkkk...', '..kyk.yk..', '.kkkkkkkk.', 'kuuuuuuuuk', 'kuUUuUUuuk', 'kkkkkkkkkk', 'kuuuuuuuuk', 'kuUuUUUuuk', 'kkkkkkkkkk'],
    heart: ['.kk.kk..', 'krrkrRk.', 'krwrrrRk', 'krrrrrRk', '.krrrRk.', '..krRk..', '...kk...'].map((r) => r.padEnd(9, '.')),
    noHeart: ['.kk.kk..', 'kddkddk.', 'kddddddk', 'kddddddk', '.kddddk.', '..kddk..', '...kk...'].map((r) => r.replace(/d/g, 'x').padEnd(9, '.')),
    coin: ['..kkkk..', '.kyyyok.', 'kywyyook', 'kywyyook', 'kyyyyook', 'kyyyoook', '.kyyook.', '..kkkk..']
};
export const sign = (kind) => spriteOf(`sign|${kind}`, SIGNS[kind], { ...C, x: '#3a3038' });

/** A white bubble with a point under it, as wide as what it holds. */
function bubble(key, width, height, draw) {
    return sprite(`bubble|${key}`, width + 2, height + 6, (g, canvas) => {
        px(g, '#f4f1e8', 2, 1, width - 2, height);
        px(g, '#f4f1e8', 1, 2, width, height - 2);
        px(g, '#bdb8ac', 2, height, width - 2, 1);
        const mid = Math.floor(width / 2);
        for (let i = 0; i < 3; i++) px(g, '#f4f1e8', mid - 1 + i, height + 1 + i, 5 - i * 2, 1);
        outline(g, canvas, INK);
        draw(g);
    });
}

// ----- The hero -----
// A young scribe of the ninth century: barefoot, in a white dhoti, a red cloth over one shoulder,
// hair in a knot, rings in the ears.

const SKIN = '#c98a5a', SKIN_DIM = '#96592f', HAIR = '#2a1a16', HAIR_LIT = '#54352a', CLOTH = '#f4ecd6', CLOTH_DIM = '#c6b892';
const SASH = '#a8402c', SASH_DIM = '#74261a', GOLD = '#d9a441', BRASS = '#e8c14a';

const LEGS = {
    // [x, y, w, h, colour]: the feet stand on y = 0
    idle: [[-3, -5, 2, 4, CLOTH_DIM], [1, -5, 2, 4, CLOTH], [-3, -1, 3, 1, SKIN_DIM], [1, -1, 3, 1, SKIN_DIM]],
    run0: [[-4, -5, 3, 2, CLOTH_DIM], [1, -5, 3, 2, CLOTH], [-6, -4, 2, 2, SKIN_DIM], [4, -3, 2, 2, SKIN_DIM]],
    run1: [[-2, -5, 2, 3, CLOTH_DIM], [0, -5, 2, 4, CLOTH], [-4, -3, 2, 2, SKIN_DIM], [0, -1, 3, 1, SKIN_DIM]],
    run2: [[-1, -5, 3, 2, CLOTH_DIM], [-2, -5, 2, 4, CLOTH], [2, -4, 2, 2, SKIN_DIM], [-3, -1, 3, 1, SKIN_DIM]],
    run3: [[-1, -5, 2, 4, CLOTH_DIM], [-2, -5, 3, 2, CLOTH], [0, -1, 3, 1, SKIN_DIM], [-4, -4, 2, 2, SKIN_DIM]],
    jump: [[-3, -5, 2, 4, CLOTH_DIM], [1, -6, 4, 2, CLOTH], [-5, -2, 3, 1, SKIN_DIM], [4, -4, 2, 2, SKIN_DIM]],
    fall: [[-3, -5, 2, 3, CLOTH_DIM], [1, -5, 2, 3, CLOTH], [-5, -3, 2, 1, SKIN_DIM], [2, -3, 3, 1, SKIN_DIM]],
    dash: [[-6, -6, 4, 2, CLOTH_DIM], [-4, -4, 5, 2, CLOTH], [-8, -6, 2, 2, SKIN_DIM], [-6, -3, 2, 1, SKIN_DIM]],
    pound: [[-2, -5, 2, 4, CLOTH_DIM], [0, -5, 2, 4, CLOTH], [-2, -1, 2, 1, SKIN_DIM], [0, -1, 3, 1, SKIN_DIM]],
    climb0: [[-3, -5, 2, 3, CLOTH_DIM], [1, -5, 2, 4, CLOTH], [-3, -2, 2, 1, SKIN_DIM], [1, -1, 2, 1, SKIN_DIM]],
    climb1: [[-3, -5, 2, 4, CLOTH_DIM], [1, -5, 2, 3, CLOTH], [-3, -1, 2, 1, SKIN_DIM], [1, -2, 2, 1, SKIN_DIM]]
};

/** The hero facing right, standing at (16, 27) of a 38 by 32 picture. No taller than a block. */
function heroSprite(pose, tail, held, blink) {
    return sprite(`hero|${pose}|${tail}|${held}|${blink}`, 38, 32, (g, canvas) => {
        g.translate(16, 27);
        const climbing = pose.startsWith('climb');
        const lean = pose === 'dash' ? 2 : pose.startsWith('run') ? 1 : 0;
        const bob = pose === 'run1' || pose === 'run3' ? -1 : 0;
        // The far arm
        if (!climbing) {
            if (pose === 'fall' || pose === 'jump') px(g, SKIN_DIM, -5 + lean, -11, 2, 3);
            else px(g, SKIN_DIM, -5 + lean, -9 + bob, 2, 3);
        }
        for (const [x, y, w, h, color] of LEGS[pose]) px(g, color, x, y, w, h);

        g.translate(lean, bob);
        px(g, SKIN, -3, -10, 6, 5);
        px(g, SKIN_DIM, -3, -10, 2, 4);
        // The cloth goes from one shoulder to the other hip
        px(g, SASH, -3, -10, 2, 1);
        px(g, SASH, -2, -9, 2, 1);
        px(g, SASH, 0, -8, 2, 1);
        px(g, SASH, 1, -7, 2, 1);
        px(g, GOLD, -3, -6, 6, 1);
        px(g, CLOTH, -3, -5, 6, 2);
        px(g, CLOTH_DIM, -3, -5, 2, 2);
        // Its ends fly behind
        const drift = [[0, 1], [-1, 0], [0, 0], [1, 1]][tail];
        px(g, SASH, -6, -7 + drift[0], 3, 1);
        px(g, SASH, -8, -6 + drift[1], 3, 1);
        px(g, GOLD, -8, -6 + drift[1]);

        // Head, with the hair in a knot behind it
        px(g, SKIN, -2, -15, 6, 5);
        px(g, SKIN_DIM, -2, -12, 2, 2);
        px(g, HAIR, -3, -16, 6, 2);
        px(g, HAIR, -3, -14, 2, 2);
        px(g, HAIR, -6, -15, 3, 3);
        px(g, HAIR_LIT, -1, -16, 3, 1);
        px(g, HAIR_LIT, -5, -15, 1, 1);
        if (climbing) {
            px(g, HAIR, -2, -15, 5, 4);
            px(g, HAIR_LIT, -1, -15, 2, 1);
            const up = pose === 'climb0' ? 0 : 2;
            px(g, SKIN, -5, -13 + up, 2, 4);
            px(g, SKIN, 3, -11 - up, 2, 4);
        } else {
            px(g, BRASS, -1, -12);
            if (blink) px(g, SKIN_DIM, 2, -13, 2, 1);
            else px(g, INK, 2, -13, 1, 2);
            px(g, SKIN, 4, -12);
            // The near arm, and what it holds
            if (held === 'drill!') {
                px(g, SKIN, -1, -9, 5, 2);
                g.drawImage(sign('drill'), 4, -12);
            } else if (pose === 'pound') {
                px(g, SKIN, -5, -10, 2, 4);
                px(g, SKIN, 3, -10, 2, 4);
            } else if (pose === 'jump' && !held) {
                px(g, SKIN, 2, -10, 2, 2);
                px(g, SKIN, 4, -12, 2, 3);
            } else {
                px(g, SKIN, -1, -9, 2, 2);
                px(g, SKIN, 0, -8, 4, 2);
                if (held === 'spear') g.drawImage(sign('spear'), -3, -10);
                else if (held === 'bomb') g.drawImage(sign('bomb'), 3, -12);
                else if (held === 'drill') g.drawImage(sign('drill'), 3, -11);
            }
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        outline(g, canvas, INK);
    });
}

/** The hero up close, for the status bar. */
export const portrait = () => sprite('portrait', 22, 22, (g, canvas) => {
    px(g, SKIN, 3, 17, 15, 5);
    px(g, SKIN_DIM, 3, 17, 4, 5);
    for (let i = 0; i < 5; i++) px(g, SASH, 5 + i * 2, 17 + i, 5, 1);
    px(g, GOLD, 10, 18, 4, 1);
    px(g, SKIN_DIM, 8, 14, 5, 4);
    px(g, SKIN, 6, 5, 11, 10);
    px(g, SKIN, 7, 15, 8, 1);
    px(g, SKIN_DIM, 6, 11, 2, 4);
    px(g, SKIN_DIM, 8, 15, 5, 1);
    px(g, HAIR, 5, 2, 11, 4);
    px(g, HAIR, 5, 6, 3, 4);
    px(g, HAIR, 14, 6, 2, 1);
    px(g, HAIR, 1, 3, 4, 5);
    px(g, HAIR_LIT, 8, 2, 5, 1);
    px(g, HAIR_LIT, 2, 4, 2, 1);
    px(g, SKIN, 6, 10, 2, 2);
    px(g, BRASS, 6, 12, 1, 2);
    px(g, HAIR, 10, 7, 2, 1);
    px(g, HAIR, 14, 7, 2, 1);
    px(g, INK, 11, 9, 1, 2);
    px(g, INK, 15, 9, 1, 2);
    px(g, SKIN_DIM, 13, 11, 1, 1);
    px(g, SASH_DIM, 11, 13, 4, 1);
    outline(g, canvas, INK);
});

export function heroPose() {
    if (player.climbing) return `climb${Math.floor(player.y / (TILE_SIZE * 0.4)) % 2}`;
    if (player.pounding) return 'pound';
    if (player.dashTimer > 0) return 'dash';
    if (!player.onGround && player.coyoteTime < 5) return player.vy < 0 ? 'jump' : 'fall';
    if (Math.abs(player.vx) < TILE_SIZE * 0.012) return 'idle';
    return `run${Math.floor(player.x / (TILE_SIZE * 0.42)) % 4}`;
}

function drawHeroSprite(g, picture, x, feet, facing, stretch = 0) {
    const h = Math.round(32 * (1 - stretch * 0.6));
    const w = Math.round(38 * (1 + stretch * 0.5));
    g.save();
    g.translate(x, feet);
    if (facing < 0) g.scale(-1, 1);
    g.drawImage(picture, Math.round((-16 * w) / 38), Math.round((-27 * h) / 32), w, h);
    g.restore();
}

export function drawPlayer(g, at) {
    const { power, ability } = gameState;
    const x = at(player.x + player.width / 2);
    const feet = at(player.y + player.height);
    if (power.rush === 0 && player.dashTimer === 0 && Math.floor(player.invulnerableTimer / 4) % 2 === 1) return;

    const pose = heroPose();
    const drilling = player.drillTimer > 0;
    const held = drilling ? 'drill!' : ability.uses > 0 ? ability.kind : '';
    let picture = heroSprite(pose, tick(pose === 'idle' ? 12 : 4, 4), held, pose === 'idle' && gameState.levelFrames % 200 < 7);
    if (power.rush > 0 && tick(3, 2)) picture = flat(`rush${pose}${held}`, picture, ['#ffd23c', '#ff8a1c', '#ffffff'][tick(6, 3)]);
    const wall = player.isWallSliding ? player.wallDir : 0;
    drawHeroSprite(g, picture, x + wall, feet, wall ? -wall : player.facing, player.dashTimer > 0 ? 0 : player.squash);

    // The plates go on the back
    if (gameState.load?.held) g.drawImage(sign('load'), x - 5 - player.facing * 7, feet - 17);
    if (drilling) {
        for (let i = 0; i < 3; i++) {
            const d = hash(gameState.levelFrames, i, 4);
            px(g, i % 2 ? '#ffd23c' : '#ffffff', x + player.facing * (14 + Math.round(d * 6)), feet - 5 - Math.round(hash(i, gameState.levelFrames) * 10), 2, 1);
        }
    }
    if (power.shield) {
        const cy = feet - 9;
        for (let i = 0; i < 20; i++) {
            if ((i + tick(5, 4)) % 4 === 0) continue;
            const a = (i / 20) * Math.PI * 2;
            px(g, i % 2 ? '#4fd0ee' : '#c4f3ff', Math.round(x + Math.cos(a) * 14), Math.round(cy + Math.sin(a) * 14), 2, 2);
        }
    }
}

/** The streak a dash leaves. */
export const drawGhost = (g, ghost, at) => {
    const picture = heroSprite('dash', 0, '', false);
    drawHeroSprite(g, flat('ghost', picture, ghost.color), at(ghost.x + ghost.w / 2), at(ghost.y + ghost.h), ghost.facing);
};

// ----- Stone beasts -----
// The animals of the temple walls, each cut from its own stone.

const BEASTS = {
    walker: { face: '#d9a050', dim: '#a06a30', lit: '#f6cf8a', deep: '#5c3818' }, // a lion, of sandstone
    flyer: { face: '#b9d0c4', dim: '#7c9a90', lit: '#eaf6ea', deep: '#3c5450' }, // a goose, of pale schist
    charger: { face: '#8a8fa8', dim: '#5f637c', lit: '#bcc2d8', deep: '#33364a' }, // an elephant, of basalt
    spiky: { face: '#c8553c', dim: '#8a3224', lit: '#f0906c', deep: '#471610' } // a makara, of laterite
};
export const BUG_CHIPS = Object.fromEntries(Object.entries(BEASTS).map(([kind, c]) => [kind, [c.face, c.dim, c.lit]]));

/** Facing right, standing at (12, 20) of a 24 by 24 picture. */
export function bugSprite(kind, frame, angry = false) {
    return sprite(`bug|${kind}|${frame}|${angry}`, 24, 24, (g, canvas) => {
        const { face, dim, lit, deep } = BEASTS[kind];
        g.translate(12, 20);
        // Its eyes are alight
        const eye = (x, y) => {
            px(g, deep, x - 1, y - 1, 3, 3);
            px(g, angry ? '#ff5a2c' : '#ffe26a', x, y, 2, 1);
            px(g, '#ffffff', x + 1, y);
        };
        const legs = (places, tall) => places.forEach((x, i) => {
            const up = (i + frame) % 2;
            px(g, i % 2 ? dim : face, x, -tall, 3, tall - up);
            px(g, lit, x, -1 - up, 3, 1);
        });
        if (kind === 'flyer') {
            const up = frame ? -4 : 1;
            shape(g, dim, [[-1, -8], [-5, -13 + up], [2, -12 + up], [3, -7]]);
            shape(g, face, [[-9, -9], [-3, -9], [4, -7], [3, -3], [-4, -2]]);
            px(g, lit, -6, -9, 6, 1);
            // Curls of the tail, and feathers
            px(g, lit, -10, -10, 2, 2);
            px(g, dim, -11, -8, 3, 2);
            for (const x of [-4, -1]) px(g, deep, x, -6, 2, 1);
            shape(g, lit, [[-4, -8], [-9, -12 + up], [-6, -7 + up], [0, -6]]);
            // The neck, and the head with its beak
            px(g, face, 3, -11, 2, 6);
            px(g, lit, 3, -11, 1, 5);
            ball(g, face, 5, -11, 2.4);
            px(g, '#f28c1c', 8, -11, 3, 2);
            eye(5, -12);
        } else if (kind === 'charger') {
            legs([-8, -5, 0, 3], 4);
            shape(g, face, [[-10, -4], [-9, -10], [-5, -13], [2, -13], [5, -9], [5, -3], [-9, -3]]);
            px(g, lit, -6, -13, 8, 1);
            px(g, dim, -9, -5, 12, 2);
            // A cloth on its back
            px(g, '#b03a26', -6, -12, 6, 6);
            px(g, '#e8c14a', -6, -7, 6, 1);
            px(g, '#e8c14a', -4, -10, 2, 1);
            // Head, ear, trunk and tusk
            ball(g, face, 5, -9, 4);
            px(g, lit, 4, -13, 3, 1);
            ball(g, dim, 1, -9, 2.6);
            px(g, deep, 0, -9, 1, 3);
            px(g, face, 8, -8, 2, 5);
            px(g, lit, 9, angry ? -9 : -3, 2, 1);
            px(g, '#fff6dc', 7, -6, 4, 1);
            px(g, '#fff6dc', 10, -7);
            eye(5, -10);
        } else if (kind === 'spiky') {
            legs([-6, -2, 2], 3);
            // Spines that no one jumps on
            for (let i = 0; i < 4; i++) shape(g, i % 2 ? '#ffffff' : '#ecd9c0', [[-9 + i * 4, -7], [-7 + i * 4, -15 - (i % 2)], [-5 + i * 4, -7]]);
            shape(g, face, [[-9, -3], [-9, -7], [-5, -9], [4, -9], [6, -7], [6, -2], [-8, -2]]);
            px(g, lit, -6, -9, 9, 1);
            for (let x = -7; x < 4; x += 3) for (const y of [-7, -5]) px(g, deep, x + (y === -5 ? 1 : 0), y, 2, 1);
            // The curled tail, and jaws with a rolled snout
            px(g, dim, -11, -9, 2, 5);
            px(g, lit, -11, -10, 3, 1);
            px(g, face, 5, -8, 5, 3);
            px(g, lit, 8, -10, 2, 2);
            px(g, dim, 5, -4, 5, 2);
            px(g, '#ffffff', 6, -5);
            px(g, '#ffffff', 8, -5);
            eye(4, -8);
        } else {
            legs([-7, -4, 0, 3], 4);
            shape(g, face, [[-8, -3], [-8, -8], [-4, -10], [3, -10], [4, -3]]);
            px(g, lit, -6, -10, 7, 1);
            px(g, dim, -8, -5, 11, 2);
            // The tail stands up, with a tuft
            px(g, face, -10, -11, 1, 6);
            px(g, dim, -11, -13, 3, 3);
            // A mane in rows of curls
            ball(g, dim, 3, -9, 5);
            for (const [x, y] of [[-1, -12], [2, -14], [-2, -9], [-1, -6], [2, -5]]) {
                px(g, lit, x, y, 2, 1);
                px(g, deep, x, y + 1, 2, 1);
            }
            px(g, face, 3, -11, 5, 6);
            px(g, lit, 3, -12, 4, 1);
            px(g, deep, 5, -6, 4, 1);
            px(g, '#ffffff', 6, -6);
            px(g, '#ffffff', 8, -6);
            px(g, lit, 8, -9, 1, 2);
            eye(5, -10);
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        outline(g, canvas, INK);
    });
}

export function drawEnemy(g, enemy, at) {
    const { kind, dir } = enemy;
    const warning = enemy.charge > 60;
    const x = at(enemy.x + enemy.width / 2) + (warning ? tick(2, 2) * 2 - 1 : 0);
    const feet = at(enemy.y + enemy.height);
    const angry = kind === 'charger' && enemy.charge > 0;
    g.save();
    g.translate(x, feet);
    if (dir < 0) g.scale(-1, 1);
    g.drawImage(bugSprite(kind, tick(kind === 'flyer' || angry ? 3 : 8, 2), angry), -12, -20);
    g.restore();
    if (warning) {
        g.drawImage(bubble('!', 9, 11, (b) => {
            px(b, '#e0281e', 4, 3, 3, 5);
            px(b, '#e0281e', 4, 9, 3, 2);
        }), x - 5, feet - 34);
    }
}

// ----- Pieces -----

const PLATFORMS = {
    fixed: (g, w) => {
        px(g, INK, 0, 0, w, 6);
        for (let x = 0; x < w; x += 8) {
            px(g, '#a8743f', x, 1, 7, 2);
            px(g, '#d3a063', x, 0, 7, 1);
            px(g, '#6d4422', x, 3, 7, 1);
            px(g, '#e8d2a0', x + 1, 2);
        }
        px(g, '#4a2d16', 1, 5, 2, 3);
        px(g, '#4a2d16', w - 3, 5, 2, 3);
    },
    crumble: (g, w) => {
        px(g, INK, 0, 0, w, 6);
        px(g, '#8a8178', 0, 1, w, 4);
        px(g, '#b8aea2', 0, 0, w, 1);
        px(g, '#5a534c', 0, 4, w, 1);
        for (const [x, y] of [[4, 0], [5, 1], [5, 2], [4, 3], [10, 1], [11, 2], [10, 3], [11, 4]]) px(g, INK, x, y);
        for (const x of [2, 8, 13]) px(g, '#5a534c', x, 6, 1, 1 + (x % 3));
    },
    // A carved beam, with arrows for the way it goes
    sideways: (g, w) => {
        px(g, INK, 0, 0, w, 7);
        px(g, '#e0a866', 1, 1, w - 2, 1);
        px(g, '#8a5430', 1, 2, w - 2, 4);
        px(g, '#5c3319', 1, 5, w - 2, 1);
        for (let x = 5; x < w - 6; x += 7) for (let i = 0; i < 2; i++) {
            const left = x < w / 2;
            px(g, '#ffd98a', x + (left ? i : 2 - i), 3 - i, 1, 1 + i * 2);
        }
    },
    // A red one, with brass
    lift: (g, w) => {
        px(g, INK, 0, 0, w, 7);
        px(g, '#f0c060', 1, 1, w - 2, 1);
        px(g, '#9a3322', 1, 2, w - 2, 4);
        for (let x = 6; x < w - 6; x += 12) {
            for (let i = 0; i < 3; i++) px(g, '#fff0c8', x + 2 - i, 2 + i, 1 + i * 2, 1);
        }
        for (const x of [2, w - 5]) px(g, '#f0c060', x, 2, 3, 4);
    }
};

function drawPlatform(g, p, at) {
    if (p.gone) return;
    const x = at(p.x);
    const y = at(p.y);
    if (p.box === 'spear') {
        // Blinks before it drops
        if (p.left < 90 && Math.floor(p.left / 8) % 2) return;
        g.save();
        g.translate(x + 8, y + 1);
        if (p.dir < 0) g.scale(-1, 1);
        g.drawImage(sign('spear'), -7, -2);
        g.restore();
        return;
    }
    const width = p.box === 'fixed' || p.box === 'crumble' ? ART : ART * 3;
    const wobble = p.timer ? tick(2, 2) * 2 - 1 : 0;
    g.drawImage(sprite(`platform|${p.box}`, width, 9, (c) => PLATFORMS[p.box](c, width)), x + wobble, y);
}

const TINTS = { red: ['#e0483a', '#8f1f18'], blue: ['#4a9be0', '#1f4f8f'] };

/** A gate: bars in the colour of what works it. The open ones leave a faint frame. */
export const gateSprite = (color, open) => sprite(`gate|${color}|${open}`, ART, ART, (g) => {
    const [lit, dim] = TINTS[color];
    if (open) {
        g.globalAlpha = 0.55;
        for (const [x, y, w, h] of [[0, 0, 4, 1], [12, 0, 4, 1], [0, 15, 4, 1], [12, 15, 4, 1], [0, 0, 1, 4], [15, 0, 1, 4], [0, 12, 1, 4], [15, 12, 1, 4]]) px(g, lit, x, y, w, h);
        return;
    }
    // Planks, with bands and studs of brass
    px(g, INK, 0, 0, ART, ART);
    for (const x of [1, 6, 11]) {
        px(g, dim, x, 0, 4, ART);
        px(g, lit, x, 0, 2, ART);
    }
    for (const y of [2, 11]) {
        px(g, INK, 0, y - 1, ART, 5);
        px(g, '#e0b455', 0, y, ART, 1);
        px(g, '#8a5f1e', 0, y + 1, ART, 2);
        for (const x of [2, 7, 12]) px(g, '#fff0b0', x, y + 1, 2, 1);
    }
});

/** A block of stone with rope round it, heavy enough to hold a plate down. */
export const ironBox = () => sprite('ironBox', ART, ART, (g) => {
    px(g, INK, 0, 0, 16, 16);
    px(g, '#9a958c', 1, 1, 14, 14);
    px(g, '#d0cabc', 1, 1, 14, 1);
    px(g, '#d0cabc', 1, 1, 1, 14);
    px(g, '#5f5a54', 14, 2, 1, 13);
    px(g, '#5f5a54', 2, 14, 13, 1);
    px(g, '#77726a', 3, 3, 10, 10);
    for (let i = 1; i < 15; i++) {
        px(g, i % 2 ? '#d9b070' : '#8a6230', i, 7, 1, 2);
        px(g, i % 2 ? '#d9b070' : '#8a6230', 7, i, 2, 1);
    }
    px(g, '#5c3f1c', 6, 6, 4, 4);
    px(g, '#e8c88a', 7, 7, 2, 1);
    // Which way it goes
    for (let i = 0; i < 2; i++) {
        px(g, '#fff0c8', 4 - i, 5 - i, 1, 1 + i * 2);
        px(g, '#fff0c8', 11 + i, 5 - i, 1, 1 + i * 2);
    }
});

/** tilt: from -1, leaning left, to 1. */
export const leverSprite = (color, tilt) => sprite(`lever|${color}|${Math.round(tilt * 6)}`, ART, ART, (g, canvas) => {
    const [lit, dim] = TINTS[color];
    px(g, '#77726a', 4, 12, 8, 3);
    px(g, '#d0cabc', 4, 12, 8, 1);
    const angle = (Math.round(tilt * 6) / 6) * 0.62;
    const at = (far) => [8 + Math.sin(angle) * far, 12 - Math.cos(angle) * far];
    for (let i = 0; i < 8; i++) px(g, '#e0b455', Math.round(at(i)[0] - 1), Math.round(at(i)[1]) - 1, 2, 1);
    const [x, y] = at(8.6);
    ball(g, lit, x, y, 2.6);
    px(g, dim, Math.round(x) - 1, Math.round(y) + 1, 2, 1);
    outline(g, canvas, INK);
});

export const plateSprite = (color, down) => sprite(`plate|${color}|${down}`, ART, 6, (g) => {
    const [lit, dim] = TINTS[color];
    px(g, INK, 0, 4, 16, 2);
    const y = down ? 3 : 1;
    px(g, INK, 1, y - 1, 14, 5 - y);
    px(g, dim, 2, y, 12, 4 - y);
    px(g, lit, 2, y, 12, 1);
});

const rungs = () => sprite('ladder', ART, ART, (g) => {
    for (const x of [2, 12]) {
        px(g, INK, x - 1, 0, 4, ART);
        px(g, '#a8743f', x, 0, 2, ART);
        px(g, '#d3a063', x, 0, 1, ART);
    }
    for (const y of [2, 7, 12]) {
        px(g, INK, 4, y - 1, 7, 4);
        px(g, '#d3a063', 3, y, 10, 1);
        px(g, '#a8743f', 3, y + 1, 10, 1);
    }
});

/** What stands behind everything that moves: ladders, plates, levers and open gates. */
export function drawMechanisms(g, onScreen, at, isHere) {
    for (const cell of gameState.ladders) {
        const [c, r] = cell.split(',').map(Number);
        if (isHere(c)) g.drawImage(rungs(), c * ART, r * ART);
    }
    for (const gate of gameState.gates) if (isHere(gate.c)) g.drawImage(gateSprite(gate.color, gate.open), gate.c * ART, gate.r * ART);
    for (const plate of gameState.plates) if (onScreen(plate)) g.drawImage(plateSprite(plate.color, plate.down), plate.c * ART, (plate.r + 1) * ART - 5);
    for (const lever of gameState.levers) if (onScreen(lever)) g.drawImage(leverSprite(lever.color, lever.tilt), lever.c * ART, lever.r * ART);
}

export function drawBoxes(g, onScreen, at) {
    for (const box of gameState.boxes) if (onScreen(box)) g.drawImage(ironBox(), at(box.x), at(box.y));
}

const spikes = () => sprite('spikes', ART, 12, (g, canvas) => {
    for (let i = 0; i < 3; i++) {
        const x = 1 + i * 5;
        shape(g, '#aab4bf', [[x, 11], [x + 2, 2 - (i % 2)], [x + 4, 11]]);
        px(g, '#f2f6fa', x + 1, 6, 1, 5);
        px(g, '#f2f6fa', x + 2, 2, 1, 3);
        px(g, '#6a747f', x + 3, 8, 1, 3);
    }
    px(g, '#4a525c', 0, 10, ART, 2);
    outline(g, canvas, INK);
});

/** A drum: its skin throws up whoever lands on it. */
const spring = (up) => sprite(`spring|${up}`, 14, 16, (g) => {
    const top = up ? 2 : 6;
    px(g, INK, 0, top, 14, 16 - top);
    px(g, '#a8482c', 1, top + 3, 12, 12 - top);
    px(g, '#d9704a', 1, top + 3, 3, 12 - top);
    px(g, '#74261a', 10, top + 3, 3, 12 - top);
    // Laces
    for (let y = top + 3, i = 0; y < 14; y++, i++) for (const x of [2, 6, 10]) px(g, '#f0d9a0', x + (i % 4 < 2 ? i % 2 : 1 - (i % 2)), y);
    px(g, '#f4e8cc', 1, top + 1, 12, 2);
    px(g, '#ffffff', 2, top + 1, 7, 1);
    px(g, '#3a2a24', 5, top + 1, 4, 1);
    px(g, '#e0b455', 1, 14, 12, 1);
});

/** A banner on a staff, 26 dots high, that narrows to a point. mark: the sun on it, for the finish. */
const pennant = (colors, frame, mark) => sprite(`flag|${colors[0]}|${frame}|${mark}`, 26, 32, (g, canvas) => {
    px(g, '#7a4a24', 3, 3, 2, 28);
    px(g, '#b98148', 3, 3, 1, 28);
    for (const y of [12, 20]) px(g, '#e0b455', 3, y, 2, 1);
    ball(g, '#ffd23c', 4, 2, 1.6);
    for (let x = 0; x < 19; x++) {
        const y = 4 + Math.round(Math.sin((x + frame * 4) / 2.6) * (x / 12));
        const tall = x < 8 ? 11 : 11 - Math.round((x - 8) * 0.8);
        px(g, colors[0], 5 + x, y, 1, tall);
        px(g, colors[1], 5 + x, y + tall - 2, 1, 2);
        px(g, colors[1], 5 + x, y, 1, 1);
        if (mark && x > 1 && x < 8) {
            const r = [1, 2, 3, 3, 2, 1][x - 2];
            px(g, '#fff0b0', 5 + x, y + 5 - r, 1, r * 2);
        }
    }
    outline(g, canvas, INK);
});

/** A slab with writing on it. Its letters light up once it has been read. */
const inscription = (read) => sprite(`inscription|${read}`, 16, 24, (g, canvas) => {
    px(g, '#8b8478', 3, 3, 10, 18);
    px(g, '#8b8478', 5, 1, 6, 2);
    px(g, '#b9b1a1', 3, 3, 1, 18);
    px(g, '#b9b1a1', 5, 1, 6, 1);
    px(g, '#5f594f', 12, 3, 1, 18);
    px(g, '#6f685c', 1, 20, 14, 3);
    px(g, '#a39b8b', 1, 20, 14, 1);
    const ink = read ? '#ffd23c' : '#3c372f';
    // A round mark at the top, and lines of letters
    px(g, ink, 7, 3, 2, 1);
    px(g, ink, 6, 4, 1, 2);
    px(g, ink, 9, 4, 1, 2);
    px(g, ink, 7, 6, 2, 1);
    [[5, 2, 8, 3], [5, 3, 9, 2], [5, 1, 7, 4], [5, 3, 9, 1]].forEach(([a, wide, b, wider], i) => {
        px(g, ink, a, 9 + i * 3, wide, 1);
        px(g, ink, b, 9 + i * 3, wider, 1);
        px(g, ink, a, 10 + i * 3, 1, 1);
        px(g, ink, b + wider - 1, 10 + i * 3, 1, 1);
    });
    outline(g, canvas, INK);
});

function drawItem(g, item, at) {
    const x = at(item.x + item.width / 2);
    const y = at(item.y + item.height / 2);
    if (item.kind === 'stone') {
        g.drawImage(inscription(Boolean(item.reached)), x - 8, at(item.y + item.height) - 23);
        return;
    }
    if (item.kind === 'checkpoint') {
        const colors = item.reached ? ['#5fc43c', '#357f20'] : ['#aab4bf', '#77828e'];
        g.drawImage(pennant(colors, item.reached ? tick(8, 4) : 0, false), x - 8, at(item.y + item.height) - 31);
        return;
    }
    const bob = Math.round(Math.sin(gameState.levelFrames / 14 + item.c) * 1.4);
    const picture = sign(item.kind);
    // A glow behind it, and its shadow below, so that it is seen against any wall
    const wide = tick(10, 4) % 2;
    glow(g, '255, 236, 170', x, y + bob, 14 + wide, 0.45);
    px(g, 'rgba(0, 0, 0, 0.3)', x - 4 + wide, y + 8, 8 - wide * 2, 1);
    g.drawImage(picture, x - Math.round(picture.width / 2), y - Math.round(picture.height / 2) + bob);
}

const COIN_WIDTHS = [8, 6, 2, 6];
export function drawCoin(g, coin, at) {
    const frame = coin.isMagnetized ? tick(3, 4) : Math.floor(gameState.levelFrames / 8 + coin.c) % 4;
    const w = COIN_WIDTHS[frame];
    const picture = sprite(`coin|${frame}`, 10, 11, (g2, canvas) => {
        const from = 5 - w / 2;
        px(g2, '#f2a51c', from, 3, w, 5);
        if (w > 2) px(g2, '#f2a51c', from + 1, 2, w - 2, 7);
        if (w > 4) px(g2, '#f2a51c', from + 2, 1, w - 4, 9);
        px(g2, '#ffe26a', from + (w > 2 ? 1 : 0), 3, Math.ceil(w / 2) - (w > 2 ? 1 : 0), 5);
        // A lotus struck into it
        if (w > 5) {
            px(g2, '#b86a0c', 5, 3, 1, 5);
            px(g2, '#b86a0c', 3, 5, 5, 1);
        }
        px(g2, '#fffbe0', from + (w > 2 ? 2 : 0), 3, 1, 3);
        outline(g2, canvas, INK);
    });
    g.drawImage(picture, at(coin.x + coin.width / 2) - 5, at(coin.y + coin.height / 2) - 5);
}

/** Grey and limp until the level has what it asks for. */
export function drawFlag(g, flag, at) {
    const shut = !gameState.isInfinite && !flag.triggered && Boolean(missing());
    const colors = shut ? ['#8b95a0', '#5d6670'] : flag.triggered ? ['#ffd23c', '#e08a1c'] : ['#e0602c', '#ffd23c'];
    g.drawImage(pennant(colors, shut ? 0 : tick(8, 4), !flag.triggered), at(flag.x) + 1, at(flag.y + flag.height) - 31);
}

/** An oil lamp on a stand. flame: 0 out, 1 to 3 burning. */
const oilLamp = (flame) => sprite(`oilLamp|${flame}`, 14, 22, (g, canvas) => {
    px(g, '#c8963c', 6, 12, 2, 7);
    px(g, '#8a5f1e', 7, 12, 1, 7);
    px(g, '#c8963c', 3, 19, 8, 2);
    px(g, '#8a5f1e', 3, 20, 8, 1);
    px(g, '#e8bd62', 2, 9, 10, 1);
    px(g, '#c8963c', 3, 10, 8, 2);
    if (flame) {
        px(g, '#f28c1c', 5, 4 - (flame % 2), 4, 5 + (flame % 2));
        px(g, '#ffd23c', 6, 3 + (flame % 3 ? 0 : 1), 2, 5);
        px(g, '#fffbe0', 6, 6, 2, 2);
    } else px(g, '#3a3038', 7, 7, 1, 2);
    outline(g, canvas, INK);
});

function drawObjectives(g, onScreen, at) {
    for (const lamp of gameState.lamps) {
        if (!onScreen(lamp)) continue;
        const x = at(lamp.x + lamp.width / 2);
        const feet = at(lamp.y + lamp.height);
        // It flickers when it is about to go out
        const low = !gameState.lampsDone && lamp.lit < LAMP_STEPS * 0.3;
        const lit = (gameState.lampsDone || lamp.lit > 0) && !(low && tick(5, 3) === 0);
        if (lit) {
            glow(g, '255, 200, 90', x, feet - 15, 44 + tick(7, 2), 0.6);
        }
        g.drawImage(oilLamp(lit ? 1 + tick(6, 3) : 0), x - 7, feet - 21);
    }
    for (const leaf of gameState.leaves) if (!leaf.taken && onScreen(leaf)) drawItem(g, { ...leaf, kind: 'leaves' }, at);
    const { load } = gameState;
    if (load && !load.held && onScreen(load)) g.drawImage(sign('load'), at(load.x + load.width / 2) - 5, at(load.y + load.height) - 9);
}

/** Platforms, spikes, springs, what was thrown, and what can be picked up. */
export function drawPieces(g, onScreen, at) {
    for (const p of gameState.platforms) if (onScreen(p)) drawPlatform(g, p, at);
    for (const s of gameState.spikes) if (onScreen(s)) g.drawImage(spikes(), at(s.x), at(s.y + s.height) - 12);
    for (const s of gameState.springs) if (onScreen(s)) g.drawImage(spring(s.push > 0), at(s.x + s.width / 2) - 7, at(s.y + s.height) - 16);
    for (const item of gameState.items) if (onScreen(item)) drawItem(g, item, at);
    drawObjectives(g, onScreen, at);
}

export function drawThrown(g, t, at, drawBarrel) {
    const x = at(t.x + t.width / 2);
    const y = at(t.y + t.height / 2);
    g.save();
    g.translate(x, y);
    if (t.kind === 'spear') {
        if (t.vx < 0) g.scale(-1, 1);
        px(g, 'rgba(255, 255, 255, 0.5)', -20, 0, 12, 1);
        g.drawImage(sign('spear'), -7, -2);
    } else {
        // Quarter turns, so that no dot is ever slanted
        g.rotate((Math.floor(t.steps / 5) % 4) * -Math.sign(t.vx || 1) * (Math.PI / 2));
        if (t.kind === 'barrel') drawBarrel(g, -8, -8);
        else {
            const bomb = sign('bomb');
            g.drawImage(t.steps < 24 && tick(3, 2) ? flat('bomb', bomb, '#ffffff') : bomb, -4, -5);
        }
    }
    g.restore();
}
