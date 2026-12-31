// The hero, the bugs and the pieces of a level, as pixel art. Coordinates are dots, 16 to a block;
// `at` turns a place in the world into them (view.js).
import { gameState, player, TILE_SIZE } from './model.js';
import { ART, ball, flat, hash, outline, shape, sprite, spriteOf } from './pixels.js';

const INK = '#0d0c12';
const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};
const tick = (every, frames) => Math.floor(gameState.levelFrames / every) % frames;

// ----- Signs: what is carried, picked up and counted -----

const C = {
    k: INK, w: '#ffffff', s: '#c9d2dc', d: '#77828e', r: '#e0281e', R: '#8f1512', y: '#ffd23c', o: '#f28c1c',
    g: '#4f5a3a', G: '#7f9152', b: '#7a4a24', B: '#b98148', c: '#4fd0ee', C: '#1f7fa8', p: '#b45cf0', P: '#6a2a9c', l: '#ecc9ff'
};
const SIGNS = {
    bomb: ['....kyy.', '...kskyk', '..kddk..', '.kGGggk.', 'kGwGgggk', 'kGGggggk', 'kGgggggk', '.kggggk.', '..kkkk..'],
    spear: ['..........kk..', 'kkkkkkkkkkksk.', 'BBBBBBBBBkswsk', 'kkkkkkkkkkksk.', '..........kk..'],
    drill: ['kkkk.......', 'krrkkkk....', 'krrksdskk..', 'kRRkdsdsdkk', 'krrksdskk..', 'kRRkkkk....', 'kkkk.......'],
    shield: ['kkkkkkkkk', 'kcccwCCCk', 'kccwcCCCk', 'kccccCCCk', 'kccccCCCk', '.kcccCCk.', '..kccCk..', '...kkk...'],
    magnet: ['kkkk.kkkk', 'kwwk.kwwk', 'krrk.krrk', 'krrk.krrk', 'krrkkkrRk', 'krrrrrrRk', '.krrrrRk.', '..kkkkk..'],
    rush: ['....kkkk', '...kyyk.', '..kyyk..', '.kyyyykk', '.kkkyyyk', '...kyyk.', '..kyyk..', '..kyk...', '..kk....'],
    heart: ['.kk.kk..', 'krrkrRk.', 'krwrrrRk', 'krrrrrRk', '.krrrRk.', '..krRk..', '...kk...'].map((r) => r.padEnd(9, '.')),
    noHeart: ['.kk.kk..', 'kddkddk.', 'kddddddk', 'kddddddk', '.kddddk.', '..kddk..', '...kk...'].map((r) => r.replace(/d/g, 'x').padEnd(9, '.')),
    coin: ['..kkkk..', '.kyyyok.', 'kywyyook', 'kywyyook', 'kyyyyook', 'kyyyoook', '.kyyook.', '..kkkk..'],
    gem: ['.kkkkk.', 'klpppPk', 'kpllpPk', '.kppPk.', '..kpk..', '...k...']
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

const SKIN = '#c98a5a', SKIN_DIM = '#96592f', HAIR = '#2a1a16', VEST = '#3f6f8f', VEST_DIM = '#284a63', VEST_LIT = '#6da3c2';
const PANTS = '#6d6a45', PANTS_DIM = '#4a4830', BOOT = '#2b211c', BAND = '#e0281e', BAND_DIM = '#96150f';

const LEGS = {
    // [x, y, w, h, colour]: the feet stand on y = 0
    idle: [[-4, -6, 3, 4, PANTS_DIM], [1, -6, 3, 4, PANTS], [-4, -2, 4, 2, BOOT], [1, -2, 4, 2, BOOT]],
    run0: [[-5, -6, 4, 3, PANTS_DIM], [1, -6, 4, 3, PANTS], [-8, -4, 4, 2, BOOT], [4, -3, 4, 2, BOOT]],
    run1: [[-3, -6, 3, 4, PANTS_DIM], [0, -6, 3, 4, PANTS], [-5, -3, 3, 2, BOOT], [0, -2, 4, 2, BOOT]],
    run2: [[-1, -6, 4, 3, PANTS_DIM], [-3, -6, 3, 4, PANTS], [3, -4, 3, 2, BOOT], [-4, -2, 4, 2, BOOT]],
    run3: [[-1, -6, 3, 4, PANTS_DIM], [-3, -6, 4, 3, PANTS], [0, -2, 4, 2, BOOT], [-6, -4, 3, 2, BOOT]],
    jump: [[-4, -6, 3, 4, PANTS_DIM], [1, -7, 5, 3, PANTS], [-6, -2, 4, 2, BOOT], [3, -4, 4, 2, BOOT]],
    fall: [[-4, -6, 3, 3, PANTS_DIM], [1, -6, 3, 3, PANTS], [-6, -4, 3, 2, BOOT], [3, -4, 4, 2, BOOT]],
    dash: [[-8, -7, 6, 3, PANTS_DIM], [-5, -5, 6, 3, PANTS], [-11, -7, 4, 2, BOOT], [-9, -4, 4, 2, BOOT]],
    pound: [[-3, -6, 3, 4, PANTS_DIM], [0, -6, 3, 4, PANTS], [-3, -2, 3, 2, BOOT], [0, -2, 4, 2, BOOT]]
};

/** The hero facing right, standing at (16, 27) of a 38 by 32 picture. */
export function heroSprite(pose, tail, held, blink) {
    return sprite(`hero|${pose}|${tail}|${held}|${blink}`, 38, 32, (g, canvas) => {
        g.translate(16, 27);
        const lean = pose === 'dash' ? 3 : pose.startsWith('run') ? 1 : 0;
        const bob = pose === 'run1' || pose === 'run3' ? -1 : 0;
        // The far arm
        if (pose === 'fall' || pose === 'jump') px(g, SKIN_DIM, -7 + lean, -12, 2, 4);
        else px(g, SKIN_DIM, -6 + lean, -11 + bob, 2, 4);
        for (const [x, y, w, h, color] of LEGS[pose]) px(g, color, x, y, w, h);

        g.translate(lean, bob);
        px(g, VEST, -4, -12, 8, 6);
        px(g, VEST_DIM, -4, -12, 2, 6);
        px(g, VEST_LIT, 1, -12, 2, 1);
        px(g, SKIN, 0, -12, 2, 2);
        px(g, '#1c1a20', -4, -7, 8, 1);
        px(g, '#e8c14a', 1, -7, 2, 1);

        // Head, hair and headband
        px(g, SKIN, -3, -18, 7, 6);
        px(g, SKIN_DIM, -3, -15, 2, 3);
        px(g, SKIN_DIM, -1, -13, 4, 1);
        px(g, SKIN, 4, -15);
        px(g, HAIR, -4, -20, 8, 2);
        px(g, HAIR, -4, -18, 2, 3);
        px(g, HAIR, -2, -21, 5, 1);
        px(g, BAND, -4, -18, 8, 1);
        px(g, BAND_DIM, -4, -17, 2, 1);
        if (blink) px(g, SKIN_DIM, 1, -16, 3, 1);
        else {
            px(g, HAIR, 1, -17, 3, 1);
            px(g, '#ffffff', 1, -16, 3, 1);
            px(g, INK, 2, -16);
            px(g, INK, 3, -16);
        }
        // The ends of the headband fly behind
        const drift = [[0, 1], [-1, 0], [0, 0], [1, 1]][tail];
        px(g, BAND, -7, -18 + drift[0], 3, 1);
        px(g, BAND, -9, -17 + drift[1], 3, 1);
        px(g, BAND_DIM, -7, -16 + drift[1], 2, 1);

        // The near arm, and what it holds
        if (held === 'drill!') {
            px(g, SKIN, -2, -11, 6, 2);
            g.drawImage(sign('drill'), 4, -14);
        } else if (pose === 'pound') {
            px(g, SKIN, -5, -12, 2, 5);
            px(g, SKIN, 3, -12, 2, 5);
            px(g, BAND_DIM, 3, -8, 2, 1);
        } else if (pose === 'jump' && !held) {
            px(g, SKIN, 2, -13, 2, 2);
            px(g, SKIN, 4, -15, 2, 3);
        } else {
            px(g, SKIN, -2, -11, 2, 3);
            px(g, SKIN, -1, -9, 5, 2);
            px(g, BAND_DIM, 2, -9, 1, 2);
            if (held === 'spear') g.drawImage(sign('spear'), -3, -11);
            else if (held === 'bomb') g.drawImage(sign('bomb'), 3, -13);
            else if (held === 'drill') g.drawImage(sign('drill'), 3, -12);
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        outline(g, canvas, INK);
    });
}

export function heroPose() {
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

// ----- Bugs -----

/** Facing right, standing at (12, 20) of a 24 by 24 picture. */
export function bugSprite(kind, frame, angry = false) {
    return sprite(`bug|${kind}|${frame}|${angry}`, 24, 24, (g, canvas) => {
        g.translate(12, 20);
        const legs = (color) => {
            for (let i = 0; i < 3; i++) {
                const x = -5 + i * 4 + ((i + frame) % 2 ? 1 : -1);
                px(g, color, x, -3, 1, 2);
                px(g, color, x + ((i + frame) % 2 ? 1 : 0), -1, 2, 1);
            }
        };
        const eye = (x, y) => {
            px(g, '#ffffff', x, y, 2, 2);
            px(g, INK, x + 1, y + (angry ? 0 : 1), 1, 1);
            if (angry) px(g, INK, x - 1, y - 1, 3, 1);
        };
        if (kind === 'flyer') {
            const up = frame ? -4 : 1;
            shape(g, '#dff3ff', [[-3, -9], [-9, -11 + up], [-7, -7 + up], [-1, -7]]);
            shape(g, '#a9cfe6', [[-1, -9], [-4, -14 + up], [1, -12 + up], [2, -8]]);
            ball(g, '#7a2fb4', -3, -5, 4);
            px(g, '#ffd23c', -5, -8, 1, 6);
            px(g, '#ffd23c', -2, -9, 1, 8);
            px(g, INK, -9, -5, 2, 1);
            ball(g, '#a24fe0', 3, -6, 3.4);
            px(g, '#d79bff', 2, -9, 3, 1);
            eye(4, -8);
            px(g, INK, 5, -11, 1, 2);
            px(g, INK, 6, -12);
        } else if (kind === 'charger') {
            legs('#3a1c08');
            shape(g, '#d9730f', [[-8, -3], [-8, -8], [-5, -11], [2, -11], [5, -7], [5, -3]]);
            px(g, '#8f4508', -8, -4, 13, 2);
            px(g, '#ffb04a', -4, -11, 6, 1);
            px(g, '#8f4508', -2, -10, 1, 6);
            px(g, '#6e3306', 3, -9, 5, 6);
            shape(g, '#f4e3c0', [[7, -6], [11, -12], [10, -6], [8, -4]]);
            eye(5, -8);
        } else if (kind === 'spiky') {
            legs('#22262c');
            for (let i = 0; i < 4; i++) shape(g, i % 2 ? '#ffffff' : '#d8dee6', [[-8 + i * 4, -6], [-6 + i * 4, -14 - (i % 2) * 2], [-4 + i * 4, -6]]);
            shape(g, '#59636f', [[-8, -3], [-8, -7], [-5, -9], [4, -9], [6, -6], [6, -3]]);
            px(g, '#3a424c', -8, -4, 14, 2);
            px(g, '#8b97a4', -5, -9, 8, 1);
            px(g, '#2f353d', 4, -8, 4, 5);
            eye(5, -7);
        } else {
            legs('#2a0f0c');
            shape(g, '#c22a20', [[-8, -3], [-7, -8], [-3, -11], [2, -10], [4, -7], [4, -3]]);
            px(g, '#7d1511', -8, -4, 12, 2);
            px(g, '#ff7a5e', -4, -11, 5, 1);
            for (const [x, y] of [[-6, -7], [-2, -9], [-3, -6], [1, -7]]) px(g, '#3d0b0a', x, y, 2, 2);
            px(g, '#3a1a18', 3, -9, 5, 6);
            eye(5, -8);
            px(g, INK, 6, -12, 1, 3);
            px(g, INK, 7, -13);
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        outline(g, canvas, INK);
    });
}
export const BUG_CHIPS = { walker: ['#c22a20', '#7d1511', '#9ad03c'], flyer: ['#a24fe0', '#ffd23c', '#9ad03c'], charger: ['#d9730f', '#8f4508', '#9ad03c'], spiky: ['#59636f', '#d8dee6', '#9ad03c'] };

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
    sideways: (g, w) => {
        px(g, INK, 0, 0, w, 7);
        px(g, '#8d99a5', 1, 1, w - 2, 1);
        px(g, '#56616d', 1, 2, w - 2, 4);
        for (let x = 2; x < w - 4; x += 8) shape(g, '#ffd23c', [[x + 3, 2], [x + 6, 2], [x + 3, 6], [x, 6]]);
    },
    lift: (g, w) => {
        px(g, INK, 0, 0, w, 7);
        px(g, '#c9d2dc', 1, 1, w - 2, 1);
        px(g, '#8f1512', 1, 2, w - 2, 4);
        for (let x = 6; x < w - 6; x += 12) {
            for (let i = 0; i < 3; i++) px(g, '#ffffff', x + 2 - i, 2 + i, 1 + i * 2, 1);
        }
        for (const x of [3, w - 6]) px(g, '#ffd23c', x, 3, 3, 2);
    }
};

export function drawPlatform(g, p, at) {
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

export const spikes = () => sprite('spikes', ART, 12, (g, canvas) => {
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

export const spring = (up) => sprite(`spring|${up}`, 14, 16, (g) => {
    const top = up ? 1 : 7;
    px(g, INK, 1, 13, 12, 3);
    px(g, '#56616d', 2, 14, 10, 1);
    for (let y = top + 3, i = 0; y < 13; y += 2, i++) {
        px(g, INK, 3, y, 8, 2);
        px(g, '#c9d2dc', i % 2 ? 4 : 6, y, 4, 1);
    }
    px(g, INK, 0, top, 14, 4);
    px(g, '#e0281e', 1, top + 1, 12, 2);
    px(g, '#ff8a70', 1, top + 1, 12, 1);
});

/** A flag on a pole, 26 dots high. */
const pennant = (colors, frame, check) => sprite(`flag|${colors[0]}|${frame}|${check}`, 24, 32, (g, canvas) => {
    px(g, '#7b8591', 3, 3, 2, 28);
    px(g, '#c9d2dc', 3, 3, 1, 28);
    ball(g, '#ffd23c', 4, 2, 1.6);
    for (let x = 0; x < 16; x++) {
        const y = 4 + Math.round(Math.sin((x + frame * 4) / 2.6) * (x / 10));
        for (let i = 0; i < 10; i++) {
            const color = check ? ((x >> 2) + (i >> 2)) % 2 ? colors[0] : colors[1] : i < 5 ? colors[0] : colors[1];
            px(g, color, 5 + x, y + i);
        }
    }
    outline(g, canvas, INK);
});

export function drawItem(g, item, at) {
    const x = at(item.x + item.width / 2);
    const y = at(item.y + item.height / 2);
    if (item.kind === 'checkpoint') {
        const colors = item.reached ? ['#5fc43c', '#357f20'] : ['#aab4bf', '#77828e'];
        g.drawImage(pennant(colors, item.reached ? tick(8, 4) : 0, false), x - 8, at(item.y + item.height) - 31);
        return;
    }
    const bob = Math.round(Math.sin(gameState.levelFrames / 14 + item.c) * 1.4);
    if (item.kind === 'gem') {
        const gem = sprite('gem', 15, 15, (c, canvas) => {
            shape(c, '#b45cf0', [[4, 2], [11, 2], [14, 6], [7.5, 14], [1, 6]]);
            shape(c, '#6a2a9c', [[9, 6], [14, 6], [7.5, 14]]);
            shape(c, '#ecc9ff', [[4, 2], [8, 2], [6, 6], [1, 6]]);
            px(c, '#ffffff', 4, 3, 2, 1);
            outline(c, canvas, INK);
        });
        g.drawImage(gem, x - 7, y - 7 + bob);
        const glint = tick(5, 12);
        if (glint < 3) {
            px(g, '#ffffff', x - 4, y - 7 + bob - (glint === 1 ? 1 : 0), 1, glint === 1 ? 3 : 1);
            if (glint === 1) px(g, '#ffffff', x - 5, y - 6 + bob, 3, 1);
        }
        return;
    }
    const picture = sign(item.kind);
    const box = bubble(item.kind, picture.width + 4, 13, (b) =>
        b.drawImage(picture, 3, Math.round((14 - picture.height) / 2) + 1));
    g.drawImage(box, x - Math.round(box.width / 2), y - 9 + bob);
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
        if (w > 5) px(g2, '#b86a0c', 5, 3, 1, 5);
        px(g2, '#fffbe0', from + (w > 2 ? 2 : 0), 3, 1, 3);
        outline(g2, canvas, INK);
    });
    g.drawImage(picture, at(coin.x + coin.width / 2) - 5, at(coin.y + coin.height / 2) - 5);
}

export const drawFlag = (g, flag, at) =>
    g.drawImage(pennant(flag.triggered ? ['#ffd23c', '#e08a1c'] : ['#f4f1e8', '#1c1a20'], tick(8, 4), !flag.triggered),
        at(flag.x) + 1, at(flag.y + flag.height) - 31);

/** Platforms, spikes, springs, what was thrown, and what can be picked up. */
export function drawPieces(g, onScreen, at) {
    for (const p of gameState.platforms) if (onScreen(p)) drawPlatform(g, p, at);
    for (const s of gameState.spikes) if (onScreen(s)) g.drawImage(spikes(), at(s.x), at(s.y + s.height) - 12);
    for (const s of gameState.springs) if (onScreen(s)) g.drawImage(spring(s.push > 0), at(s.x + s.width / 2) - 7, at(s.y + s.height) - 16);
    for (const item of gameState.items) if (onScreen(item)) drawItem(g, item, at);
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
