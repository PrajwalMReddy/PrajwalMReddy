// The hero, the stone beasts and the pieces of a level, as pixel art. Coordinates are dots, 16 to a block;
// `at` turns a place in the world into them (view.js).
import { gameState, player, TILE_SIZE } from './model.js';
import { LAMP_STEPS, missing } from './objectives.js';
import { arrowSprite } from './actors.js';
import { relief } from './houses.js';
import { carve } from './letters.js';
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
    captives: ['kkkkkkkkkk', 'kBkBkkBkBk', 'kBkEkkEkBk', 'kBkEEEEkBk', 'kBkuuuukBk', 'kBkukkukBk', 'kBkuuuukBk', 'kBkrrrrkBk', 'kBkrrrrkBk', 'kkkkkkkkkk'],
    rope: ['kkk..........', 'kBkk.........', 'kBByykk......', 'kBkkkyyykkkkk', 'kBk..kkkyyyBk', 'kBk.....kkkBk', 'kkk.......kBk', '..........kkk'],
    elephant: ['..kkkkkk....', '.kMrrrMMkkk.', 'kMMryrMMkMMk', 'kMMrrrMMkMkk', 'kMMMMMMMMMMk', 'kMMMMMMMkwwk', 'kMMkkkMMkMMk', 'kMMk.kMMkkMk', 'kkkk.kkkk.kk'],
    guardian: ['.kk....kk.', 'kaakkkkaak', 'kaAaaaaAak', '.kakaakak.', '.kaaaaaak.', 'kaAaAAaAak', 'kakwkkwkak', '.kkrrrrkk.', '..kaaaak..', '...kkkk...'],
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
// A young rogue of the ninth century: barefoot, in a white dhoti, a red cloth over one shoulder,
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
    hang: [[-4, -5, 2, 4, CLOTH_DIM], [-1, -5, 3, 4, CLOTH], [-5, -1, 2, 1, SKIN_DIM], [0, -1, 3, 1, SKIN_DIM]],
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
        if (pose === 'hang') px(g, SKIN_DIM, -4, -18, 2, 9);
        else if (!climbing) {
            if (pose === 'fall' || pose === 'jump') px(g, SKIN_DIM, -5 + lean, -11, 2, 3);
            else px(g, SKIN_DIM, -5 + lean, -9 + bob, 2, 3);
        }
        for (const [x, y, w, h, color] of LEGS[pose]) {
            px(g, color, x, y, w, h);
            if (color !== SKIN_DIM && h > 2) px(g, SASH, x, y + h - 1, w, 1); // the border of the dhoti
        }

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
        px(g, CLOTH_DIM, 1, -5, 1, 2);
        if (!climbing) {
            // A necklace, an armlet, and the palm leaves with the clues
            px(g, GOLD, 1, -10, 2, 1);
            px(g, '#5c3f1c', -6, -11, 3, 6);
            px(g, '#ecd291', -6, -11, 2, 6);
            px(g, '#a8402c', -6, -9, 3, 1);
        }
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
        px(g, HAIR, -6, -16, 3, 4);
        px(g, GOLD, -4, -14, 1, 2);
        px(g, HAIR_LIT, -1, -16, 3, 1);
        px(g, HAIR_LIT, -5, -15, 1, 1);
        if (climbing) {
            px(g, HAIR, -2, -15, 5, 4);
            px(g, HAIR_LIT, -1, -15, 2, 1);
            const up = pose === 'climb0' ? 0 : 2;
            px(g, SKIN, -5, -13 + up, 2, 4);
            px(g, SKIN, 3, -11 - up, 2, 4);
        } else {
            px(g, BRASS, -1, -12, 1, 2);
            if (blink) px(g, SKIN_DIM, 2, -13, 2, 1);
            else px(g, INK, 2, -13, 1, 2);
            px(g, SKIN, 4, -12);
            // The near arm, and what it holds
            if (held === 'drill!') {
                px(g, SKIN, -1, -9, 5, 2);
                g.drawImage(sign('drill'), 4, -12);
            } else if (pose === 'hang') {
                px(g, SKIN, 3, -18, 2, 9);
                px(g, SKIN, 2, -10, 2, 2);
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
    // A ring in the ear, a band round the knot, a mark on the brow, beads
    px(g, BRASS, 5, 12, 2, 3);
    px(g, SKIN_DIM, 6, 13);
    px(g, BRASS, 4, 4, 1, 4);
    px(g, '#c43a24', 13, 6, 1, 2);
    for (let x = 7; x < 15; x += 2) px(g, BRASS, x, 17);
    px(g, HAIR, 10, 7, 2, 1);
    px(g, HAIR, 14, 7, 2, 1);
    px(g, INK, 11, 9, 1, 2);
    px(g, INK, 15, 9, 1, 2);
    px(g, SKIN_DIM, 13, 11, 1, 1);
    px(g, SASH_DIM, 11, 13, 4, 1);
    outline(g, canvas, INK);
});

export function heroPose() {
    if (player.rope) return 'hang';
    if (player.mount) return 'idle';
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
    const x = at(player.x + player.width / 2) - (player.mount ? player.facing * 4 : 0);
    const feet = at(player.y + player.height) - (player.mount ? 27 : 0);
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

// l, f, d, k: from the lightest to the darkest of its stone. e: the eye, w: ivory, r: cloth, y: gold.
const BEASTS = {
    // The lion of the Kadambas: round eyes, curls in rows, and a tail like a flame
    walker: {
        colors: { l: '#f8d490', f: '#dca552', d: '#a8702f', k: '#5a3516' }, legs: [[4, 'f'], [8, 'd'], [13, 'f'], [17, 'd']], tall: 4,
        rows: [
            '..l...........l...l....', '.lyl.........lfkkkfl...', '.yyyl.......dldfffdld..', '.lyy.......dlflfffflfd.', '..ff.......ldkwfffkwfl.', '..ff......dlfkkfffkkffl',
            '..ff.llllldfdffflffffll', '..fflfffffdldfkkkkkkkk.', '...fffffffdfdfkwkkkwk..', '...ffffffflddlkrrrrrk..', '...dffffffyyddffffffl..', '...ddffffddkyyyyddd....'
        ]
    },
    // The goose of the friezes: a tail of leaves, and a string of pearls in its beak
    flyer: {
        colors: { l: '#f2fbef', f: '#bcd6ca', d: '#7fa095', k: '#3b5450' }, legs: [], tall: 2,
        rows: [
            '................lll.....', '...............lfffl....', '.l..l..........fkeffyy..', 'lfl.lfl........lfffyyyy.', '.lflffl.ll.....dff..y...', 'll.lfllff......lff..w...',
            'lffllffll.....lffd..y...', '.lfflfffllllllfffd..w...', '..lllffdffdffdfffd......', '.lffffldffdfffffd.......', '..ll..ddfffffffd........', '........dddddd..........', '.........y..y...........'
        ]
    },
    // A royal elephant: a cloth with gold, a net of pearls on its brow
    charger: {
        colors: { l: '#c4cade', f: '#8f95ae', d: '#646983', k: '#353950' }, legs: [[3, 'f'], [7, 'd'], [13, 'f'], [17, 'd']], tall: 4,
        rows: [
            '......lllllllll..........', '....llfyyyyyyyfll.lll....', '...lfffyrrrrryfffllyyl...', '..lffffyryyyryffdlywywl..', '..fffffyrrrrryfddddywyfl.', '.dfffffyryyyryfddkddfkeff', '.dfffffyrrrrryfddkddfkkff',
            'd.fffffyyyyyyyfdddkdfffffl', 'd.ffffffyfyfyffddddffwwwwww', 'k.ffffffffffffffddff..ffl', '..dfffffffffffffffd...dff.', '...dddddddddddddd....lff..'
        ]
    },
    // The makara of the gateways: a rolled snout, jaws of a crocodile, a tail of scrolls, spines on its back
    spiky: {
        colors: { l: '#f4a07a', f: '#cc5c40', d: '#8f3626', k: '#48160f' }, legs: [[6, 'f'], [10, 'd'], [15, 'f']], tall: 3,
        rows: [
            '.......w...w...w...w.......', '..ll...w..ww..ww..ww....ll.', '.lffl.ww.www.www.www...lffl', 'lf..fl.wwkwwkwwkwwkw...fd.f', 'lf.lfl.llllllllllllll..ffl.', '.lffd.lfkffkffkffffffl..ffl',
            '..lffllffkffkffkfkkefffffff', '...lfffkffkffkfffkkffffffl.', '...dffffkffkffkffffwkwkwkw.', '....dddfffffffffffkkkkkkkk.', '......dddddddddddfffwfwfl..'
        ]
    }
};
export const BUG_CHIPS = Object.fromEntries(Object.entries(BEASTS).map(([kind, c]) => [kind, [c.colors.f, c.colors.d, c.colors.l]]));

/** Facing right, standing at (16, 26) of a 32 by 30 picture. */
export function bugSprite(kind, frame, angry = false) {
    return sprite(`bug|${kind}|${frame}|${angry}`, 32, 30, (g, canvas) => {
        const { colors, rows, legs, tall } = BEASTS[kind];
        const paint = { ...colors, e: angry ? '#ff5a2c' : '#ffe26a', w: '#fff8e4', r: '#b03a26', y: '#e8bd50' };
        const left = 16 - Math.round(Math.max(...rows.map((row) => row.length)) / 2);
        const top = 26 - tall - rows.length;
        legs.forEach(([x, color], i) => {
            const up = (i + frame) % 2;
            px(g, colors[color], left + x, 26 - tall - 1, 3, tall + 1 - up);
            px(g, colors.l, left + x, 25 - up, 3, 1);
        });
        rows.forEach((row, y) => [...row].forEach((char, x) => {
            if (paint[char]) px(g, paint[char], left + x, top + y);
        }));
        if (kind === 'flyer') {
            // The wing, up or down, in three rows of feathers
            const way = frame ? -1 : 1;
            for (let i = 0; i < 8; i++) {
                const long = 8 - Math.abs(i - 2);
                const y = top + 7 + way * i;
                px(g, [colors.l, colors.f, colors.d][i % 3], left + 13 - i - long + 4, y, long, 1);
            }
        }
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
    g.drawImage(bugSprite(kind, tick(kind === 'flyer' || angry ? 3 : 8, 2), angry), -16, -26);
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
    // An eave of stone, with a horseshoe window and lotus buds under it
    fixed: (g, w) => {
        px(g, INK, 0, 0, w, 6);
        px(g, '#f0d29a', 0, 0, w, 1);
        px(g, '#c99a5e', 0, 1, w, 2);
        px(g, '#8f6536', 0, 3, w, 2);
        for (const x of [2, 11]) {
            px(g, '#c99a5e', x, 5, 3, 2);
            px(g, '#8f6536', x + 1, 7);
        }
        px(g, '#f0d29a', 6, 1, 4, 4);
        px(g, '#4f3317', 7, 2, 2, 3);
    },
    // Old bricks, coming apart
    crumble: (g, w) => {
        px(g, INK, 0, 0, w, 6);
        for (const [x, y, wide] of [[0, 0, 6], [7, 0, 6], [14, 0, 2], [0, 3, 3], [4, 3, 6], [11, 3, 5]]) {
            px(g, '#a8543a', x, y, wide, 2);
            px(g, '#d98a68', x, y, wide - 1, 1);
        }
        for (const [x, y] of [[3, 1], [10, 2], [9, 1], [6, 4], [13, 3]]) px(g, INK, x, y);
        for (const x of [2, 8, 13]) px(g, '#7a3826', x, 6, 2, 1 + (x % 3));
    },
    // A carved beam, with arrows for the way it goes
    sideways: (g, w) => {
        px(g, INK, 0, 0, w, 7);
        px(g, '#e0a866', 1, 1, w - 2, 1);
        px(g, '#8a5430', 1, 2, w - 2, 4);
        px(g, '#5c3319', 1, 5, w - 2, 1);
        // A makara's head at each end
        for (const [x, way] of [[0, 1], [w - 1, -1]]) {
            const at = (dx, y, color, wide = 1, tall = 1) => px(g, color, way > 0 ? x + dx : x - dx - wide + 1, y, wide, tall);
            at(0, 0, '#e0b455', 7, 7);
            at(0, 4, INK, 4, 1);
            at(0, 0, '#fff0b0', 3, 1);
            at(4, 2, INK, 2, 1);
            at(6, 0, '#8a5f1e', 1, 7);
        }
        for (let x = 12; x < w - 12; x += 7) for (let i = 0; i < 2; i++) {
            const left = x < w / 2;
            px(g, '#ffd98a', x + (left ? i : 2 - i), 3 - i, 1, 1 + i * 2);
        }
    },
    // A lotus seat
    lift: (g, w) => {
        px(g, INK, 0, 0, w, 3);
        px(g, '#ffe6b8', 1, 0, w - 2, 1);
        px(g, '#e0a24a', 1, 1, w - 2, 1);
        for (let x = 0; x < w; x += 6) {
            shape(g, INK, [[x, 2], [x + 6, 2], [x + 5, 6], [x + 3, 9], [x + 1, 6]]);
            shape(g, '#c4483a', [[x + 1, 2], [x + 5, 2], [x + 4, 6], [x + 3, 8], [x + 2, 6]]);
            px(g, '#f2a08a', x + 2, 2, 1, 4);
        }
        px(g, '#ffe6b8', w / 2 - 1, 3, 2, 1);
        px(g, '#ffe6b8', w / 2 - 2, 4, 4, 1);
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
    px(g, '#77726a', 2, 2, 12, 12);
    relief(g, 'lotus', { light: '#e4dcc8', dim: '#a8a296', dark: '#4a453f' }, 2, 2);
    // Which way it goes
    for (let i = 0; i < 2; i++) {
        px(g, '#ffd23c', 2 - i, 8 - 1 + i - 1, 1, 3 - i * 2);
        px(g, '#ffd23c', 13 + i, 8 - 1 + i - 1, 1, 3 - i * 2);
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
    // Bamboo, tied with rope
    for (const x of [2, 12]) {
        px(g, INK, x - 1, 0, 4, ART);
        px(g, '#a8a04a', x, 0, 2, ART);
        px(g, '#dcd680', x, 0, 1, ART);
        px(g, '#6a6428', x, 9, 2, 1);
    }
    for (const y of [2, 7, 12]) {
        px(g, INK, 4, y - 1, 7, 4);
        px(g, '#dcd680', 3, y, 10, 1);
        px(g, '#a8a04a', 3, y + 1, 10, 1);
        for (const x of [2, 12]) {
            px(g, '#c98a50', x, y, 2, 2);
            px(g, '#7a4a24', x + 1, y + 1);
        }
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
    // Spear heads, shaped like leaves, set in a beam
    for (let i = 0; i < 3; i++) {
        const x = 1 + i * 5;
        const y = 1 + (i % 2);
        shape(g, '#a9b4c0', [[x + 2, y], [x + 4, y + 4], [x + 3, y + 7], [x + 1, y + 7], [x, y + 4]]);
        px(g, '#f2f6fa', x + 1, y + 2, 1, 4);
        px(g, '#5f6a76', x + 2, y + 1, 1, 7);
        px(g, '#e0b455', x + 1, 8, 3, 1);
    }
    px(g, '#6d4422', 0, 9, ART, 3);
    px(g, '#a8743f', 0, 9, ART, 1);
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

/** The row-of-flags banner of the Rashtrakutas: small flags on three cross-beams. */
const banner = (colors, frame) => sprite(`banner|${colors[0]}|${frame}`, 26, 34, (g, canvas) => {
    px(g, '#7a4a24', 12, 4, 2, 28);
    px(g, '#b98148', 12, 4, 1, 28);
    px(g, '#77726a', 9, 31, 8, 2);
    px(g, '#ffd23c', 12, 1, 2, 3);
    px(g, '#ffd23c', 11, 2, 4, 1);
    [[6, 9], [13, 7], [20, 5]].forEach(([y, half], row) => {
        px(g, '#e0b455', 13 - half, y, half * 2, 1);
        for (let x = -half; x < half - 1; x += 4) {
            const sway = (x + row + frame) % 3 === 0 ? 1 : 0;
            px(g, colors[0], 13 + x, y + 1, 3, 2);
            px(g, colors[0], 13 + x + sway, y + 3, 2, 1);
            px(g, colors[1], 13 + x + sway, y + 4, 1, 1);
        }
    });
    outline(g, canvas, INK);
});

/** The way out: two pillars, and an arch that pours from the mouths of two makaras. state: shut, open or passed. */
const gateway = (state, frame) => sprite(`gateway|${state}|${frame}`, 42, 46, (g, canvas) => {
    const [lit, face, dim, deep] = state === 'shut' ? ['#b4b2b8', '#85838c', '#5d5b66', '#35343e'] : ['#ffe0a0', '#dca552', '#a06a30', '#5a3516'];
    for (const x of [6, 30]) {
        // A pillar with rings, a cushion and a foot
        px(g, face, x + 1, 18, 4, 26);
        px(g, lit, x + 1, 18, 1, 26);
        px(g, dim, x + 4, 18, 1, 26);
        for (const y of [22, 27, 37]) {
            px(g, lit, x, y, 6, 1);
            px(g, deep, x, y + 1, 6, 1);
        }
        px(g, face, x - 1, 15, 8, 3);
        px(g, lit, x - 1, 15, 8, 1);
        px(g, face, x - 1, 41, 8, 4);
        px(g, lit, x - 1, 41, 8, 1);
    }
    // The arch, in scallops
    for (let i = 0; i <= 44; i++) {
        const a = Math.PI * (i / 44);
        const x = 20.5 - Math.cos(a) * 12.5;
        const y = 15 - Math.sin(a) * 9;
        px(g, i % 6 < 2 ? lit : face, Math.round(x), Math.round(y) - 2, 2, 3);
        px(g, dim, Math.round(x), Math.round(y) + 1, 2, 1);
    }
    // Makaras looking out
    for (const way of [-1, 1]) {
        const at = (dx, y, color, wide = 1, tall = 1) => px(g, color, way > 0 ? 29 + dx : 12 - dx - wide, y, wide, tall);
        at(0, 9, face, 8, 5);
        at(0, 9, lit, 6, 1);
        at(7, 6, face, 2, 4);
        at(9, 5, lit, 2, 2);
        at(3, 10, state === 'shut' ? deep : '#ffe26a', 1, 1);
        at(4, 12, deep, 5, 1);
        at(5, 13, '#fff8e4', 1, 1);
        at(7, 13, '#fff8e4', 1, 1);
    }
    // The face of glory at the top
    px(g, face, 17, 1, 8, 6);
    px(g, lit, 17, 0, 2, 2);
    px(g, lit, 23, 0, 2, 2);
    px(g, lit, 18, 1, 6, 1);
    px(g, deep, 18, 3, 2, 1);
    px(g, deep, 22, 3, 2, 1);
    px(g, deep, 18, 5, 6, 1);
    px(g, '#fff8e4', 19, 5);
    px(g, '#fff8e4', 22, 5);
    outline(g, canvas, INK);
    if (state === 'shut') {
        // Ropes across
        for (const y of [24, 31, 38]) for (let x = 12; x < 30; x++) px(g, x % 2 ? '#a88a58' : '#6a5230', x, y + Math.round(Math.sin((x - 12) / 5.7) * 2), 1, 2);
        return;
    }
    // A garland of marigolds and mango leaves
    for (let x = 12; x < 30; x++) {
        const y = 17 + Math.round(Math.sin(((x - 12) / 18) * Math.PI) * 3);
        px(g, x % 2 ? '#ffb01c' : '#f0701c', x, y, 1, 2);
        if (x % 3 === 0) px(g, '#4f9a3e', x, y + 2, 1, 3 + ((x + frame) % 2));
    }
});

/**
 * An inscription, in lines of Kannada that light up once read. Grant stones have the sun and the moon at the top,
 * for as long as which the grant shall last, with a shrine between them; the one at Halmidi has a wheel.
 */
const inscription = (read, wheel) => sprite(`inscription|${read}|${wheel}`, 27, 40, (g, canvas) => {
    const [lit, face, dim, deep] = wheel ? ['#c9a888', '#9a7a60', '#70543f', '#3c2a20'] : ['#c2baa8', '#918a7c', '#68614f', '#3c372f'];
    px(g, face, 3, 6, 21, 30);
    px(g, face, wheel ? 7 : 4, 4, wheel ? 13 : 19, 2);
    px(g, face, wheel ? 9 : 7, 2, wheel ? 9 : 13, 2);
    px(g, lit, 3, 6, 1, 30);
    px(g, lit, wheel ? 9 : 7, 2, wheel ? 8 : 12, 1);
    px(g, dim, 23, 6, 1, 30);
    px(g, dim, 1, 36, 25, 3);
    px(g, lit, 1, 36, 25, 1);
    const ink = read ? '#ffd23c' : deep;
    if (wheel) {
        ball(g, ink, 13.5, 7, 4);
        ball(g, face, 13.5, 7, 2.6);
        px(g, ink, 13, 3, 1, 8);
        px(g, ink, 10, 7, 8, 1);
    } else {
        px(g, ink, 6, 5, 3, 3);
        px(g, ink, 19, 5, 1, 4);
        px(g, ink, 18, 5);
        px(g, ink, 18, 8);
        px(g, ink, 12, 6, 3, 3);
        px(g, ink, 13, 4, 1, 2);
        px(g, ink, 11, 9, 5, 1);
    }
    px(g, dim, 5, 12, 17, 1);
    // Of the grove, a poem, a town; cattle
    (wheel ? ['ನಗರ', 'ಕವನ', 'ದನ'] : ['ಬನದ', 'ಕವನ', 'ನಗರ']).forEach((word, i) => carve(g, ink, word, 5, 14 + i * 7));
    outline(g, canvas, INK);
});

function drawItem(g, item, at) {
    const x = at(item.x + item.width / 2);
    const y = at(item.y + item.height / 2);
    if (item.kind === 'stone') {
        g.drawImage(inscription(Boolean(item.reached), gameState.place === 'village'), x - 13, at(item.y + item.height) - 39);
        return;
    }
    if (item.kind === 'checkpoint') {
        const colors = item.reached ? ['#e0602c', '#ffd23c'] : ['#a8785c', '#7a5240'];
        g.drawImage(banner(colors, item.reached ? tick(10, 3) : 0), x - 13, at(item.y + item.height) - 33);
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
        // The lotus struck into the gold of the Kadambas
        if (w > 5) {
            for (const [x, y, wide, tall] of [[4, 2, 2, 7], [2, 4, 6, 3], [3, 3, 1, 1], [6, 3, 1, 1], [3, 7, 1, 1], [6, 7, 1, 1]]) px(g2, '#c47a10', x, y, wide, tall);
            px(g2, '#ffe26a', 4, 4, 2, 3);
            px(g2, '#8f4f08', 4, 5, 2, 1);
        }
        px(g2, '#fffbe0', from + (w > 2 ? 2 : 0), 3, 1, 3);
        outline(g2, canvas, INK);
    });
    g.drawImage(picture, at(coin.x + coin.width / 2) - 5, at(coin.y + coin.height / 2) - 5);
}

/** Grey and limp until the level has what it asks for. */
export function drawFlag(g, flag, at) {
    const shut = !gameState.isInfinite && !flag.triggered && Boolean(missing());
    const x = at(flag.x + (flag.width || TILE_SIZE) / 2);
    const foot = at(flag.y + flag.height);
    // Light in the way through, once it is open
    if (!shut) glow(g, '255, 214, 120', x, foot - 16, 26 + tick(12, 2), flag.triggered ? 0.9 : 0.6);
    g.drawImage(gateway(shut ? 'shut' : 'open', shut ? 0 : tick(16, 2)), x - 21, foot - 45);
}

/** An oil lamp on a stand. flame: 0 out, 1 to 3 burning. */
const oilLamp = (flame) => sprite(`oilLamp|${flame}`, 20, 30, (g, canvas) => {
    const [lit, face, dim] = ['#ffe08a', '#d09a3c', '#8a5f1e'];
    // A foot in steps, a stem with rings, a bowl with wicks all round, and a goose on top
    px(g, face, 4, 27, 12, 2);
    px(g, lit, 4, 27, 11, 1);
    px(g, face, 6, 25, 8, 2);
    px(g, face, 9, 14, 2, 11);
    px(g, lit, 9, 14, 1, 11);
    for (const y of [17, 21]) {
        px(g, face, 7, y, 6, 2);
        px(g, lit, 7, y, 5, 1);
    }
    px(g, face, 3, 11, 14, 2);
    px(g, lit, 2, 10, 16, 1);
    px(g, dim, 5, 13, 10, 1);
    px(g, face, 9, 6, 2, 4);
    px(g, face, 7, 4, 5, 2);
    px(g, lit, 7, 4, 3, 1);
    px(g, face, 11, 2, 2, 3);
    px(g, lit, 13, 3);
    for (const x of [3, 15]) {
        if (!flame) {
            px(g, '#3a3038', x, 8, 1, 2);
            continue;
        }
        const up = (flame + x) % 2;
        px(g, '#f28c1c', x - 1, 5 - up, 3, 5 + up);
        px(g, '#ffd23c', x, 4 - up, 1, 6 + up);
        px(g, '#fffbe0', x, 7, 1, 2);
    }
    if (flame) {
        px(g, '#f28c1c', 6, 7, 2, 3);
        px(g, '#ffd23c', 12, 7 - (flame % 2), 2, 3);
    }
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
        g.drawImage(oilLamp(lit ? 1 + tick(6, 3) : 0), x - 10, feet - 29);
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
    } else if (t.kind === 'arrow') {
        if (t.vx < 0) g.scale(-1, 1);
        px(g, 'rgba(255, 255, 255, 0.4)', -18, 0, 9, 1);
        g.drawImage(arrowSprite(), -9, -3);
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
