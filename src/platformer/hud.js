// The status bar, banners and cards over the world. Drawn in the same dots as the world, straight on
// the screen, so that letters of other scripts can be finer.
import { formatNumber, getPlatformerText, gameState, INTRO_STEPS, TILE_SIZE } from './model.js';
import { COMBO_STEPS, multiplier, POWER_STEPS } from './physics.js';
import { widthOf, wrap, write } from './lettering.js';
import { ART, outline, shape, sprite } from './pixels.js';
import { sign } from './sprites.js';

const INK = '#0d0c12';
const GOLD = '#ffd23c';
const px = (g, color, x, y, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Runs draw(W, H, unit) with dots as the unit of length. */
function inDots(ctx, width, height, draw) {
    const unit = Math.max(1, TILE_SIZE / ART);
    ctx.save();
    ctx.scale(unit, unit);
    ctx.imageSmoothingEnabled = false;
    draw(Math.floor(width / unit), Math.floor(height / unit), unit);
    ctx.restore();
}

/** The hero up close, 64 by 64. */
const portrait = () => sprite('portrait', 64, 64, (g, canvas) => {
    const [skin, lit, dim, deep] = ['#c07f50', '#e0a474', '#8f5530', '#5f3319'];
    // Shoulders and vest
    shape(g, dim, [[2, 64], [5, 53], [16, 48], [48, 48], [59, 53], [62, 64]]);
    shape(g, skin, [[4, 64], [7, 54], [17, 50], [22, 64]]);
    shape(g, '#284a63', [[14, 64], [18, 49], [27, 51], [32, 58], [38, 51], [46, 49], [50, 64]]);
    shape(g, '#3f6f8f', [[17, 64], [20, 50], [26, 52], [30, 64]]);
    shape(g, '#6da3c2', [[19, 60], [21, 51], [23, 51], [21, 60]]);
    // Neck
    shape(g, deep, [[24, 42], [41, 42], [40, 53], [32, 58], [25, 53]]);
    shape(g, dim, [[25, 44], [35, 46], [33, 54], [26, 52]]);
    // Head
    shape(g, skin, [[18, 18], [46, 18], [47, 32], [44, 42], [38, 49], [28, 49], [21, 42], [18, 32]]);
    shape(g, dim, [[38, 20], [46, 20], [47, 32], [44, 42], [38, 49], [34, 49], [40, 40], [41, 30]]);
    shape(g, lit, [[20, 28], [27, 30], [27, 36], [22, 37]]);
    shape(g, skin, [[15, 26], [18, 24], [19, 35], [17, 34]]);
    shape(g, dim, [[46, 24], [49, 26], [47, 34], [45, 35]]);
    // Hair
    shape(g, '#1e1310', [[16, 25], [15, 14], [21, 6], [32, 3], [43, 6], [49, 14], [48, 25], [45, 18], [19, 18]]);
    for (const [x, y] of [[20, 10], [26, 6], [33, 5], [39, 8]]) shape(g, '#4a2f22', [[x, y + 5], [x + 4, y], [x + 6, y + 1], [x + 2, y + 6]]);
    // Headband, its knot behind
    shape(g, '#96150f', [[47, 17], [60, 10], [57, 17], [63, 21], [48, 21]]);
    shape(g, '#e0281e', [[16, 15], [48, 15], [48, 21], [16, 21]]);
    px(g, '#ff7a5e', 18, 15, 22, 1);
    px(g, '#96150f', 38, 16, 10, 5);
    px(g, '#96150f', 16, 20, 32, 1);
    // Brows and eyes
    shape(g, '#1e1310', [[20, 23], [30, 27], [30, 30], [20, 26]]);
    shape(g, '#1e1310', [[45, 23], [34, 27], [34, 30], [45, 26]]);
    px(g, '#ffffff', 23, 28, 6, 3);
    px(g, '#ffffff', 35, 28, 6, 3);
    px(g, INK, 26, 28, 2, 3);
    px(g, INK, 36, 28, 2, 3);
    px(g, dim, 22, 31, 7, 1);
    px(g, deep, 35, 31, 7, 1);
    // Nose, moustache and mouth
    shape(g, lit, [[31, 27], [33, 27], [34, 36], [29, 36]]);
    px(g, deep, 29, 36, 7, 1);
    px(g, dim, 34, 30, 1, 6);
    shape(g, '#1e1310', [[32, 37], [40, 39], [43, 43], [38, 41], [27, 41], [22, 43], [25, 39]]);
    px(g, '#5a1a14', 28, 42, 9, 1);
    px(g, '#ffffff', 29, 43, 7, 1);
    px(g, deep, 29, 44, 7, 1);
    // Stubble and a scar
    for (let i = 0; i < 14; i++) px(g, deep, 24 + ((i * 7) % 18), 44 + ((i * 3) % 4));
    for (let i = 0; i < 5; i++) px(g, '#f0c0a0', 21 + (i >> 1), 31 + i);
    outline(g, canvas, INK);
});

/** A steel plate with bolts. */
function plate(ctx, x, y, w, h, { face = '#23262d', edge = '#7b8591' } = {}) {
    px(ctx, INK, x, y, w, h);
    px(ctx, edge, x + 1, y + 1, w - 2, h - 2);
    px(ctx, '#3a414b', x + 2, y + 2, w - 3, h - 3);
    px(ctx, face, x + 3, y + 3, w - 6, h - 6);
    if (h < 26) return;
    for (const bx of [x + 5, x + w - 7]) {
        for (const by of [y + 5, y + h - 7]) {
            px(ctx, '#7b8591', bx, by, 2, 2);
            px(ctx, INK, bx + 1, by + 1);
        }
    }
}

/** A streak of red light with lines rushing through it. */
function streak(ctx, W, y, high, { color = [224, 24, 24], frame = 0 } = {}) {
    for (let i = 0; i < high; i++) {
        const from = Math.abs(i - high / 2) / (high / 2);
        px(ctx, `rgba(${color.join(', ')}, ${(0.92 * (1 - from ** 2.2)).toFixed(2)})`, 0, y + i, W, 1);
    }
    for (let i = 0; i < 9; i++) {
        const long = 24 + ((i * 17) % 50);
        const speed = 5 + (i % 4) * 2;
        const x = W + long - ((frame * speed + i * 97) % (W + long * 2));
        px(ctx, i % 3 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 190, 170, 0.8)', x, y + 3 + ((i * 13) % (high - 6)), long, 1);
    }
}

const levelName = () => gameState.currentLevel?.name || getPlatformerText('untitledLevel');

/** The biggest title that fits; a long one is squeezed. */
function title(ctx, text, x, y, room, unit, align = 'left', most = 3) {
    let size = most;
    while (size > 2 && widthOf(text, { size, steel: true, unit }) > room) size--;
    write(ctx, text, x, y, { size, steel: true, unit, align, room });
    return size * 7;
}

function drawIntro(ctx, W, H, unit) {
    const age = INTRO_STEPS - gameState.intro;
    const slide = still() ? 0 : Math.max(0, 1 - age / 10) ** 2 + Math.max(0, 1 - gameState.intro / 10) ** 2;
    const y = Math.round(H * 0.36);
    streak(ctx, W, y, 34, { frame: still() ? 0 : age });
    const left = W < 380 ? 2 : Math.round(W * 0.14);
    ctx.drawImage(portrait(), left - Math.round(slide * (left + 70)), y - 30);
    const x = left + 70 + Math.round(slide * W);
    title(ctx, levelName(), x, y + 17, W - left - 78, unit);
    if (!gameState.isInfinite) write(ctx, getPlatformerText('levelNumber', { n: gameState.currentLevelIdx + 1 }), x + 2, y - 5, { unit, color: '#ffe9d8' });
}

function drawBanner(ctx, W, top, unit) {
    const { text, subText, type } = gameState.milestoneBanner;
    const danger = type === 'danger';
    const room = W - 16;
    const lines = wrap(text, room, { unit });
    const high = 16 + lines.length * 11 + (subText ? 11 : 0) - 4;
    streak(ctx, W, top, high, { color: danger ? [190, 16, 20] : [38, 118, 30], frame: still() ? 0 : gameState.milestoneBanner.timer * -1 + 400 });
    let y = top + 12;
    for (const line of lines) {
        write(ctx, line, W / 2, y, { unit, align: 'center', room });
        y += 11;
    }
    if (subText) write(ctx, subText, W / 2, y, { unit, align: 'center', room, color: danger ? '#ffd0c8' : '#e2ffc8' });
    return high;
}

/** Portrait, lives, ability and takings on the left; score and combo on the right. Returns where it ends. */
function drawHud(ctx, W, unit) {
    const n = (value) => formatNumber(value, gameState.lang);
    const { ability, power, safe } = gameState;
    const L = 6 + Math.ceil(safe.left / unit);
    const R = W - 6 - Math.ceil(safe.right / unit);
    const T = 6 + Math.ceil(safe.top / unit);
    const scoreText = n(gameState.score);
    const big = W >= 380 ? 2 : 1;

    // The portrait flashes when hit
    px(ctx, INK, L, T, 34, 34);
    px(ctx, '#7b8591', L + 1, T + 1, 32, 32);
    px(ctx, gameState.lives <= 1 && Math.floor(gameState.levelFrames / 12) % 2 ? '#c1121a' : '#3b6a86', L + 2, T + 2, 30, 30);
    ctx.drawImage(portrait(), 17, 12, 30, 30, L + 2, T + 2, 30, 30);

    const x0 = L + 39;
    const scoreRoom = Math.max(50, widthOf(scoreText, { size: big, unit }) + 4);
    const label = gameState.isInfinite
        ? getPlatformerText('infiniteTitle', { stage: gameState.maxStage, distance: gameState.maxDistance })
        : getPlatformerText('levelTitle', { current: gameState.currentLevelIdx + 1, total: gameState.levels.length, name: levelName() });
    write(ctx, shorten(label, R - scoreRoom - x0 - 6, unit), x0, T + 4, { unit });

    let x = x0;
    for (let i = 0; i < Math.max(3, gameState.lives); i++, x += 10) ctx.drawImage(sign(i < gameState.lives ? 'heart' : 'noHeart'), x, T + 11);
    x += 4;
    for (const [kind, value, color] of [['coin', gameState.runCoins, GOLD], ['gem', gameState.gems, '#ecc9ff']]) {
        ctx.drawImage(sign(kind), x, T + 12);
        x += 10 + write(ctx, n(value), x + 10, T + 15, { unit, color }) + 7;
    }

    // One sign for each use left
    x = x0;
    const picture = sign(ability.kind);
    const wide = picture.width - (ability.kind === 'bomb' ? 0 : 3);
    for (let i = 0; i < Math.max(1, ability.uses); i++, x += wide) {
        ctx.globalAlpha = ability.uses > 0 ? 1 : 0.35;
        ctx.drawImage(picture, x, T + 28 - Math.round(picture.height / 2));
        ctx.globalAlpha = 1;
    }
    write(ctx, '[C]', x + 6, T + 28, { unit, color: '#aab4bf' });
    let bottom = T + 36;

    // Powers in use, and how much of each is left
    x = L;
    for (const [kind, left, color] of [
        power.shield && ['shield', 1, '#4fd0ee'],
        power.magnet > 0 && ['magnet', power.magnet / POWER_STEPS.magnet, '#ff7a5e'],
        power.rush > 0 && ['rush', power.rush / POWER_STEPS.rush, GOLD]
    ].filter(Boolean)) {
        const icon = sign(kind);
        const text = getPlatformerText(kind);
        const w = icon.width + widthOf(text, { unit }) + 5;
        ctx.drawImage(icon, x, bottom + 3);
        write(ctx, text, x + icon.width + 4, bottom + 7, { unit, color });
        px(ctx, INK, x, bottom + 14, w, 3);
        px(ctx, color, x + 1, bottom + 15, Math.round((w - 2) * left), 1);
        x += w + 8;
    }
    if (x > L) bottom += 20;

    write(ctx, scoreText, R, T + 3 + big * 3, { size: big, unit, align: 'right', color: GOLD });
    let y = T + 8 + big * 7;
    write(ctx, getPlatformerText('bestLabel', { best: Math.max(bestScore(), gameState.score) }), R, y, { unit, align: 'right', color: '#c9d2dc', room: W < 380 ? 78 : 160 });
    if (gameState.combo >= 2) {
        y += 14;
        // On a narrow screen, under everything on the left
        if (W < 380) y = Math.max(y, bottom + 8);
        const text = getPlatformerText('comboLabel', { combo: gameState.combo, times: multiplier() });
        const w = Math.max(50, write(ctx, text, R, y, { unit, align: 'right', color: multiplier() > 1 ? '#ff8a1c' : '#ffffff' }));
        px(ctx, INK, R - w, y + 7, w, 4);
        px(ctx, GOLD, R - w + 1, y + 8, Math.round((w - 2) * (gameState.comboTimer / COMBO_STEPS)), 2);
        bottom = Math.max(bottom, y + 12);
    }
    return bottom;
}

function shorten(text, room, unit) {
    if (widthOf(text, { unit }) <= room) return text;
    let cut = [...text];
    while (cut.length > 1 && widthOf(`${cut.join('')}…`, { unit }) > room) cut = cut.slice(0, -1);
    return `${cut.join('').trimEnd()}…`;
}

const bestScore = () => gameState.best[gameState.isInfinite ? 'infinite' : 'levels'];

const resultLine = () =>
    getPlatformerText(gameState.newBest ? 'newBestScore' : 'scoreAndBest', { score: gameState.score, best: bestScore() });

function dim(ctx, W, H, strength = 0.72) {
    px(ctx, `rgba(10, 7, 12, ${strength})`, 0, 0, W, H);
}

/** A card with a title on a red streak, then lines of text. Returns the place under the last line. */
function card(ctx, W, H, unit, { heading, lines, extra = 0 }) {
    const w = Math.min(300, W - 12);
    const room = w - 28;
    const rows = lines.flatMap(({ text, color }) => wrap(text, room, { unit }).map((line) => ({ line, color })));
    const h = 58 + rows.length * 13 + extra;
    const x = Math.round((W - w) / 2);
    const y = Math.max(4, Math.round((H - h) / 2));
    plate(ctx, x, y + 14, w, h - 14);
    streak(ctx, W, y, 40, { frame: still() ? 0 : gameState.endTimer });
    title(ctx, heading, W / 2, y + 20, W - 20, unit, 'center');
    let at = y + 52;
    for (const { line, color } of rows) {
        write(ctx, line, W / 2, at, { unit, align: 'center', color, room });
        at += 13;
    }
    return { x, w, at, room };
}

function button(ctx, name, text, x, y, w, unit, main) {
    const over = gameState.hoveredButton === name;
    const h = 20;
    plate(ctx, x, y, w, h, main
        ? { face: over ? '#e0281e' : '#b01a14', edge: over ? '#ffffff' : '#ff8a70' }
        : { face: over ? '#4a525c' : '#343a43', edge: over ? '#ffffff' : '#9aa5b1' });
    write(ctx, text, x + w / 2, y + h / 2, { unit, align: 'center', room: w - 12 });
    gameState.uiButtons[name] = { x: x * unit, y: y * unit, width: w * unit, height: h * unit };
}

const REASONS = { PIT: 'gameOverPitReason', ENEMY: 'gameOverEnemyReason', SPIKES: 'gameOverSpikesReason', BLAST: 'gameOverBlastReason', WALL: 'gameOverWallReason' };

export function drawInterface(ctx, width, height) {
    inDots(ctx, width, height, (W, H, unit) => {
        // Words that float up from where things happened
        for (const p of gameState.particles) {
            if (p.type !== 'text') continue;
            ctx.globalAlpha = Math.min(1, p.alpha * 2);
            const made = widthOf(p.text, { unit }) / 2 + 3;
            const x = Math.max(made, Math.min(W - made, (p.x - gameState.cameraX) / unit));
            write(ctx, p.text, x, (p.y - gameState.cameraY) / unit, { unit, align: 'center', color: p.color });
            ctx.globalAlpha = 1;
        }

        const bottom = drawHud(ctx, W, unit);
        const playing = gameState.state === 'PLAYING';
        if (playing && gameState.intro > 0) drawIntro(ctx, W, H, unit);
        else if (playing && gameState.hint) {
            ctx.globalAlpha = Math.min(1, gameState.hint.timer / 40);
            const lines = wrap(gameState.hint.text, Math.min(W - 16, 420), { unit });
            const y = Math.round(Math.max(H * 0.27, bottom + 40));
            lines.forEach((line, i) => write(ctx, line, W / 2, y + i * 13, { unit, align: 'center' }));
            ctx.globalAlpha = 1;
        }
        if (playing && gameState.milestoneBanner) drawBanner(ctx, W, bottom + 3, unit);

        if (gameState.state === 'WIN') {
            dim(ctx, W, H);
            for (const p of gameState.particles) {
                if (p.type === 'confetti') px(ctx, p.color, Math.round(p.x / unit), Math.round(p.y / unit), p.size, p.size + 1);
            }
            const { x, w, at } = card(ctx, W, H, unit, {
                heading: getPlatformerText('youWinTitle'),
                lines: [
                    { text: getPlatformerText('allLevelsCompleted'), color: '#96d05a' },
                    { text: getPlatformerText('rewardUnlocked'), color: GOLD },
                    { text: resultLine(), color: '#ffffff' }
                ],
                extra: 66
            });
            button(ctx, 'playInfinite', getPlatformerText('playUnlimitedBtn'), x + 16, at - 2, w - 32, unit, true);
            button(ctx, 'replayLevels', getPlatformerText('replayLevelsBtn'), x + 32, at + 22, w - 64, unit, false);
            write(ctx, getPlatformerText('clickButtonPrompt'), W / 2, at + 50, { unit, align: 'center', color: '#aab4bf', room: w - 20 });
        } else if (gameState.state === 'GAME_OVER') {
            dim(ctx, W, H, Math.min(0.72, gameState.endTimer / 40));
            card(ctx, W, H, unit, {
                heading: getPlatformerText('gameOverTitle'),
                lines: [
                    { text: getPlatformerText(REASONS[gameState.gameOverReason] || 'gameOverDefaultReason'), color: '#ffb0a0' },
                    {
                        text: gameState.isInfinite
                            ? getPlatformerText('infiniteRunStats', { distance: gameState.maxDistance, stage: gameState.maxStage })
                            : getPlatformerText('customLevelStats', { name: levelName() }),
                        color: '#ffffff'
                    },
                    { text: resultLine(), color: GOLD },
                    { text: getPlatformerText('runTotals', { coins: gameState.runCoins, gems: gameState.gems, bugs: gameState.kills }), color: '#ecc9ff' },
                    { text: getPlatformerText('restartActionPrompt'), color: '#8fe0f4' }
                ]
            });
        } else if (gameState.paused) {
            dim(ctx, W, H, 0.6);
            const y = Math.round(H / 2) - 22;
            streak(ctx, W, y, 40);
            title(ctx, getPlatformerText('pausedTitle'), W / 2, y + 20, W - 20, unit, 'center');
            wrap(getPlatformerText('pausedPrompt'), W - 20, { unit })
                .forEach((line, i) => write(ctx, line, W / 2, y + 52 + i * 13, { unit, align: 'center' }));
        }
    });
}

/** One line on a dark screen, before there is a game. */
export function drawNotice(ctx, width, height, text) {
    px(ctx, '#14100f', 0, 0, width, height);
    inDots(ctx, width, height, (W, H, unit) => {
        streak(ctx, W, Math.round(H / 2) - 20, 40);
        title(ctx, text, W / 2, Math.round(H / 2), W - 20, unit, 'center', 2);
    });
}

