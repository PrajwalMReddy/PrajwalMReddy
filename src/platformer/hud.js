// The status bar, messages and cards over the world, in the colours and shapes of the rest of the site.
import { formatNumber, getPlatformerText, gameState, inLanguage, INTRO_STEPS, levelNameOf } from './model.js';
import { objectives } from './objectives.js';
import { COMBO_STEPS, multiplier, POWER_STEPS } from './physics.js';
import { shorten, widthOf, wrap, write } from './lettering.js';
import { portrait, sign } from './sprites.js';
import { TOUCH_PATHS } from './touchIcons.js';

const n = (value) => formatNumber(value, gameState.lang);
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ----- The site's colours, which change with its theme -----

const TOKENS = {
    surface: '--g-surface', raised: '--g-raised', ink: '--g-ink', mute: '--g-mute', line: '--g-line', laterite: '--g-laterite',
    brass: '--g-brass', moss: '--g-moss', accent: '--g-accent', accentHover: '--g-accent-hover', danger: '--g-danger'
};
const FALLBACK = {
    surface: '#F0EEE7', raised: '#FFFFFF', ink: '#1C2A2A', mute: '#5B6A68', line: '#E3DFD4', laterite: '#8C2A1E',
    brass: '#8F6410', moss: '#3B7A2C', accent: '#8C2A1E', accentHover: '#74210F', danger: '#B42318'
};
let colors = FALLBACK;
let readAt = -Infinity;
function readColors() {
    const now = performance.now();
    if (now - readAt < 1000) return;
    readAt = now;
    const style = getComputedStyle(document.body);
    colors = Object.fromEntries(Object.entries(TOKENS).map(([name, token]) => [name, style.getPropertyValue(token).trim() || FALLBACK[name]]));
}

/** Runs draw(W, H, unit) in the site's pixels, a little larger on big screens. */
function inPixels(ctx, width, height, draw) {
    readColors();
    const ratio = window.devicePixelRatio || 1;
    const unit = ratio * Math.max(1, Math.min(1.5, Math.min(width / ratio / 1200, height / ratio / 720)));
    ctx.save();
    ctx.scale(unit, unit);
    draw(width / unit, height / unit, unit);
    ctx.restore();
}

// ----- Parts -----

function rounded(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function panel(ctx, x, y, w, h, { fill = colors.raised, edge = colors.line, r = 8 } = {}) {
    rounded(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.stroke();
}

function icon(ctx, kind, x, middle, scale = 2) {
    const picture = sign(kind);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture, x, Math.round(middle - (picture.height * scale) / 2), picture.width * scale, picture.height * scale);
    return picture.width * scale;
}

/** The site's mark under a heading: a laterite rule with a thin brass one. */
function rule(ctx, middle, y, w = 56) {
    ctx.fillStyle = colors.laterite;
    ctx.fillRect(middle - w / 2, y, w, 3);
    ctx.fillStyle = colors.brass;
    ctx.fillRect(middle - w / 2, y + 5, w, 1);
}

function bar(ctx, x, y, w, part, color) {
    ctx.fillStyle = colors.line;
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, part)), 3);
}

const touch = () => gameState.controls === 'touch';

/** One of the touch buttons' pictures. */
function touchIcon(ctx, path, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(path));
    ctx.restore();
}

/** Text with [keys] in it, as key caps. Returns its width; draws only if asked. */
function rich(ctx, text, x, y, style, really = true) {
    let at = x;
    for (const part of text.split(/(\[[^\]]*\])/)) {
        if (!part) continue;
        if (part[0] !== '[') {
            at += really ? write(ctx, part, at, y, style) : widthOf(ctx, part, style);
            continue;
        }
        const key = part.slice(1, -1);
        const inHand = touch() && key === 'ability' && sign(gameState.ability.kind);
        const picture = touch() && TOUCH_PATHS[key];
        const small = { size: style.size - 2, weight: 600, color: colors.ink };
        const w = inHand ? inHand.width * 1.5 + 12 : picture ? 24 : Math.max(22, widthOf(ctx, key, small) + 12);
        if (really) {
            panel(ctx, at, y - 11, w, 22, { fill: colors.surface, r: 5 });
            if (inHand) icon(ctx, gameState.ability.kind, at + 6, y, 1.5);
            else if (picture) touchIcon(ctx, picture, at + 5, y - 7, 14);
            else write(ctx, key, at + w / 2, y, { ...small, align: 'center' });
        }
        at += w + (text.includes(`${part}[`) ? 3 : 0); // two caps side by side
    }
    return at - x;
}

function button(ctx, name, text, x, y, w, unit, main) {
    const over = gameState.hoveredButton === name;
    const h = 42;
    panel(ctx, x, y, w, h, main
        ? { fill: over ? colors.accentHover : colors.accent, edge: over ? colors.accentHover : colors.accent }
        : { fill: over ? colors.surface : colors.raised });
    write(ctx, text, x + w / 2, y + h / 2, { weight: 600, align: 'center', room: w - 20, color: main ? '#FFFFFF' : colors.ink });
    gameState.uiButtons[name] = { x: x * unit, y: y * unit, width: w * unit, height: h * unit };
}

const levelName = () => levelNameOf(gameState.currentLevel) || getPlatformerText('untitledLevel');
const bestScore = () => gameState.best[gameState.isInfinite ? 'infinite' : 'levels'];

// ----- While playing -----

const HIGH = 44; // the status bar, and its buttons, wide enough for a finger
const HEART = 19;

/** A button at the end of a panel: a line before it, lighter under the mouse. mark(x, y) draws its sign round a middle. */
function corner(ctx, name, x, y, unit, mark) {
    const over = gameState.hoveredButton === name;
    ctx.fillStyle = colors.line;
    ctx.fillRect(x, y + 1, 1, HIGH - 2);
    if (over) {
        ctx.fillStyle = colors.surface;
        rounded(ctx, x + 5, y + 5, HIGH - 10, HIGH - 10, 5);
        ctx.fill();
    }
    ctx.fillStyle = ctx.strokeStyle = over ? colors.accent : colors.ink;
    mark(x + HIGH / 2, y + HIGH / 2);
    gameState.uiButtons[name] = { x: x * unit, y: y * unit, width: HIGH * unit, height: HIGH * unit };
}

function infoMark(ctx, x, y) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(x - 1, y - 5, 2, 2);
    ctx.fillRect(x - 1, y - 1, 2, 6);
}

function pauseMark(ctx, x, y) {
    ctx.fillRect(x - 6, y - 8, 4, 16);
    ctx.fillRect(x + 2, y - 8, 4, 16);
}

/** One row: what the player has on the left, the place in the middle, score and buttons on the right. Returns where it ends. */
function drawStatus(ctx, W, unit) {
    const { ability, power, safe } = gameState;
    const L = 10 + safe.left / unit;
    const R = W - 10 - safe.right / unit;
    const T = 10 + safe.top / unit;
    const middle = T + HIGH / 2;
    const roomy = W >= 640;
    const count = { size: 16, weight: 600, color: colors.ink };

    // Left: lives, coins, and what there is to throw with its key. On a touch screen the button shows that
    const face = W >= 480 ? 46 : 12; // a narrow window has no room for it
    const hearts = Math.max(3, gameState.lives);
    const coins = n(gameState.runCoins);
    const coinsAt = L + face + hearts * HEART + 12;
    const coinsEnd = coinsAt + 21 + widthOf(ctx, coins, count);
    const big = ability.kind === 'bomb' ? 1.75 : 2;
    const uses = n(ability.uses);
    const cap = ability.uses > 0 ? (gameState.controls === 'letters' ? '[K]' : '[C]') : '';
    const handAt = coinsEnd + 16;
    const handEnd = handAt + sign(ability.kind).width * big + 5 + widthOf(ctx, uses, count) + (cap ? 8 + rich(ctx, cap, 0, 0, { size: 14 }, false) : 0);
    const w = (touch() ? coinsEnd : handEnd) + 12 - L;
    panel(ctx, L, T, w, HIGH);
    if (face > 12) {
        ctx.save();
        rounded(ctx, L + 5, T + 5, 34, 34, 5);
        ctx.fillStyle = gameState.lives <= 1 && Math.floor(gameState.levelFrames / 16) % 2 ? colors.danger : colors.surface;
        ctx.fill();
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(portrait(), L + 5, T + 5, 34, 34);
        ctx.restore();
    }
    for (let i = 0; i < hearts; i++) icon(ctx, i < gameState.lives ? 'heart' : 'noHeart', L + face + i * HEART, middle);
    icon(ctx, 'coin', coinsAt, middle);
    write(ctx, coins, coinsAt + 21, middle, count);
    if (!touch()) {
        ctx.globalAlpha = ability.uses > 0 ? 1 : 0.45;
        let x = handAt + icon(ctx, ability.kind, handAt, middle, big) + 5;
        x += write(ctx, uses, x, middle, count) + 8;
        ctx.globalAlpha = 1;
        if (cap) rich(ctx, cap, x, middle, { size: 14 });
    }

    // Right: the best score is on the pause card
    const score = n(gameState.score);
    const label = roomy ? getPlatformerText('scoreWord') : '';
    const mute = { size: 13, color: colors.mute };
    const rw = 14 + (label ? widthOf(ctx, label, mute) + 7 : 0) + Math.max(widthOf(ctx, score, count), widthOf(ctx, n(1000), count)) + 14 + HIGH * 2;
    const buttons = R - HIGH * 2;
    panel(ctx, R - rw, T, rw, HIGH);
    if (label) write(ctx, label, R - rw + 14, middle, mute);
    write(ctx, score, buttons - 14, middle, { ...count, align: 'right' });
    corner(ctx, 'info', buttons, T, unit, (x, y) => infoMark(ctx, x, y));
    corner(ctx, 'pause', buttons + HIGH, T, unit, (x, y) => pauseMark(ctx, x, y));

    // The place, between them
    if (roomy) {
        const [number, name] = gameState.isInfinite
            ? [getPlatformerText('stageNumber', { stage: gameState.infiniteStage }), getPlatformerText('distanceRun', { distance: gameState.maxDistance })]
            : [`${n(gameState.currentLevelIdx + 1)}/${n(gameState.levels.length)}`, levelName()];
        const after = L + w + 10;
        const room = R - rw - 10 - after;
        const small = { size: 14 };
        const numberWide = widthOf(ctx, number, small) + 9;
        const text = shorten(ctx, name, room - 28 - numberWide, { size: 14, weight: 600 });
        const tw = numberWide + widthOf(ctx, text, { size: 14, weight: 600 }) + 28;
        if (room > 120) {
            const x = Math.max(after, Math.min(R - rw - 10 - tw, (W - tw) / 2));
            panel(ctx, x, T, tw, HIGH);
            write(ctx, number, x + 14, middle, { ...small, color: colors.mute });
            write(ctx, text, x + 14 + numberWide, middle, { size: 14, weight: 600, color: colors.ink });
        }
    }

    // Chips under it: what is running out, and what is to be done
    const chips = [
        power.shield && { sign: 'shield', text: getPlatformerText('shield') },
        power.magnet > 0 && { sign: 'magnet', text: getPlatformerText('magnet'), part: power.magnet / POWER_STEPS.magnet },
        power.rush > 0 && { sign: 'rush', text: getPlatformerText('rush'), part: power.rush / POWER_STEPS.rush },
        ...objectives().map((o) => ({ sign: o.kind === 'loadHeld' ? 'load' : o.kind, text: getPlatformerText(`goal_${o.kind}`, o), part: o.part, color: o.kind === 'lamps' ? colors.brass : colors.moss })),
        gameState.goal && { text: goalText(gameState.goal), part: gameState.goal.now / gameState.goal.count, color: colors.moss },
        multiplier() > 1 && { text: getPlatformerText('comboLabel', { times: multiplier() }), part: gameState.comboTimer / COMBO_STEPS }
    ].filter(Boolean);
    let x = L;
    let y = T + HIGH + 6;
    for (const chip of chips) {
        const wide = 20 + (chip.sign ? sign(chip.sign).width * 1.5 + 6 : 0) + widthOf(ctx, chip.text, { size: 13 });
        if (x > L && x + wide > R) {
            x = L;
            y += 36;
        }
        panel(ctx, x, y, wide, 30);
        const textX = chip.sign ? x + 10 + icon(ctx, chip.sign, x + 10, y + 14, 1.5) + 6 : x + 10;
        write(ctx, chip.text, textX, y + 14, { size: 13, color: colors.ink });
        if (chip.part !== undefined) bar(ctx, x + 8, y + 24, wide - 16, chip.part, chip.color || colors.brass);
        x += wide + 6;
    }
    return chips.length > 0 ? y + 30 : T + HIGH;
}

const goalText = (goal) => getPlatformerText(`goal_${goal.kind}`, { now: Math.min(goal.now, goal.count), count: goal.count });

function drawIntro(ctx, W, H) {
    const age = INTRO_STEPS - gameState.intro;
    const shown = Math.min(1, age / 12, gameState.intro / 12);
    const style = { size: 24, weight: 600 };
    const above = gameState.isInfinite ? '' : getPlatformerText('levelNumber', { n: gameState.currentLevelIdx + 1 });
    const w = Math.min(W - 24, Math.max(260, widthOf(ctx, levelName(), style) + 64));
    const x = (W - w) / 2;
    const y = H * 0.36 - 55 + (still() ? 0 : (1 - shown) * 10);
    ctx.globalAlpha = shown;
    panel(ctx, x, y, w, 110, { r: 10 });
    if (above) write(ctx, above, W / 2, y + 24, { size: 14, align: 'center', color: colors.mute });
    write(ctx, levelName(), W / 2, y + (above ? 52 : 42), { ...style, align: 'center', color: colors.ink, room: w - 32 });
    rule(ctx, W / 2, y + 80);
    ctx.globalAlpha = 1;
}

/** A panel with lines of text, in the middle of the screen. Returns where it ends. */
function message(ctx, W, top, text, { sub = '', edge = null, opacity = 1 } = {}) {
    const style = { size: 15, weight: sub || edge ? 600 : 500, color: colors.ink };
    const room = Math.min(W - 24, 640) - 32;
    const lines = wrap(ctx, text, room, style);
    const subs = sub ? wrap(ctx, sub, room, { size: 14 }) : [];
    const widths = [...lines.map((l) => rich(ctx, l, 0, 0, style, false)), ...subs.map((l) => widthOf(ctx, l, { size: 14 }))];
    const w = Math.min(W - 16, Math.max(...widths) + 32);
    const h = 18 + lines.length * 26 + subs.length * 22;
    const x = (W - w) / 2;
    ctx.globalAlpha = opacity;
    panel(ctx, x, top, w, h);
    if (edge) {
        ctx.fillStyle = edge;
        rounded(ctx, x, top, 4, h, 2);
        ctx.fill();
    }
    lines.forEach((line, i) => rich(ctx, line, W / 2 - widths[i] / 2, top + 22 + i * 26, style));
    subs.forEach((line, i) => write(ctx, line, W / 2, top + 20 + lines.length * 26 + i * 22, { size: 14, align: 'center', color: colors.mute }));
    ctx.globalAlpha = 1;
    return top + h;
}

/** What the keys are called, for the way the player holds them. */
export const KEY_NAMES = {
    arrows: { move: '[←][→]', climb: '[↑]', jump: '[Space]', dash: '[X]', pound: '[↓]', ability: '[C]' },
    letters: { move: '[A][D]', climb: '[W]', jump: '[Space]', dash: '[J]', pound: '[S]', ability: '[K]' },
    touch: { move: '[left][right]', climb: '[jump]', jump: '[jump]', dash: '[dash]', pound: '[pound]', ability: '[ability]' } // pictures: touchIcons.js, and for the ability what is in hand
};

// ----- Cards -----

/** A card over the dimmed world: a heading, lines, and buttons one under the other (side by side if wide). story: lines to read, from the left. */
function card(ctx, W, H, unit, { heading, lines = [], buttons, wide = false, story = false }) {
    ctx.fillStyle = 'rgba(10, 20, 22, 0.55)';
    ctx.fillRect(0, 0, W, H);
    const tight = H < 360; // a phone on its side: wider, and closer together
    const w = Math.min(wide ? (tight ? 680 : 560) : 380, W - 24);
    const size = story && H >= 480 ? 17 : 15;
    const head = tight ? 70 : 84;
    const step = Math.round(size * 1.6);
    const rows = lines.filter(Boolean).flatMap((line) => wrap(ctx, line, w - 48, { size }));
    const beside = wide && w >= 480;
    const h = head + rows.length * step + (rows.length ? 12 : 0) + (beside ? 1 : buttons.length) * 50 + 14;
    const x = (W - w) / 2;
    const y = Math.max(8, (H - h) / 2);
    panel(ctx, x, y, w, h, { r: 10 });
    write(ctx, heading, W / 2, y + head - 48, { size: 24, weight: 600, align: 'center', color: colors.ink, room: w - 40 });
    rule(ctx, W / 2, y + head - 24);
    rows.forEach((row, i) => write(ctx, row, story ? x + 24 : W / 2, y + head + 10 + i * step, { size, align: story ? 'left' : 'center', color: i && !wide ? colors.mute : colors.ink }));
    const from = y + head + rows.length * step + (rows.length ? 12 : 0);
    const each = beside ? (w - 48 - (buttons.length - 1) * 8) / buttons.length : w - 48;
    buttons.forEach(([name, key], i) => button(ctx, name, getPlatformerText(key), x + 24 + (beside ? i * (each + 8) : 0), from + (beside ? 0 : i * 50), each, unit, i === 0));
}

const REASONS = { PIT: 'gameOverPitReason', ENEMY: 'gameOverEnemyReason', SPIKES: 'gameOverSpikesReason', BLAST: 'gameOverBlastReason', ARROW: 'gameOverArrowReason', WALL: 'gameOverWallReason' };
const resultLine = () => getPlatformerText(gameState.newBest ? 'newBestScore' : 'scoreAndBest', { score: gameState.score, best: Math.max(bestScore(), gameState.score) });

export function drawInterface(ctx, width, height) {
    gameState.uiButtons = {};
    inPixels(ctx, width, height, (W, H, unit) => {
        // Words that float up from where things happened
        for (const p of gameState.particles) {
            if (p.type !== 'text') continue;
            const half = widthOf(ctx, p.text, { weight: 600 }) / 2 + 6;
            const x = Math.max(half, Math.min(W - half, (p.x - gameState.cameraX) / unit));
            ctx.globalAlpha = Math.min(1, p.alpha * 2);
            write(ctx, p.text, x, (p.y - gameState.cameraY) / unit, { weight: 600, align: 'center', color: p.color, halo: true });
            ctx.globalAlpha = 1;
        }

        const ending = inLanguage(gameState.currentLevel?.ending);
        if (gameState.state === 'WIN') {
            card(ctx, W, H, unit, {
                heading: getPlatformerText('youWinTitle'),
                lines: ending ? [ending, resultLine()] : [resultLine(), getPlatformerText('allLevelsCompleted')],
                wide: Boolean(ending),
                buttons: [['playInfinite', 'playUnlimitedBtn'], ['replayLevels', 'replayLevelsBtn']]
            });
        } else if (gameState.state === 'GAME_OVER') {
            card(ctx, W, H, unit, {
                heading: getPlatformerText('gameOverTitle'),
                lines: [
                    getPlatformerText(REASONS[gameState.gameOverReason] || 'gameOverDefaultReason'),
                    gameState.isInfinite && getPlatformerText('infiniteRunStats', { distance: gameState.maxDistance, stage: gameState.maxStage }),
                    resultLine(),
                    getPlatformerText('runTotals', { coins: gameState.runCoins, bugs: gameState.kills })
                ],
                buttons: [['again', 'playAgainBtn']]
            });
        } else if (gameState.welcome) {
            const { index, finished } = gameState.welcome;
            card(ctx, W, H, unit, {
                heading: getPlatformerText('welcomeBackTitle'),
                lines: [index === null ? getPlatformerText('allLevelsCompleted') : getPlatformerText('reachedLevel', { n: index + 1, name: levelName() })],
                buttons: index === null ? [['playInfinite', 'playUnlimitedBtn'], ['replayLevels', 'replayLevelsBtn']]
                    : [['continueRun', 'resumeBtn'], ...(finished ? [['playInfinite', 'playUnlimitedBtn']] : []), ['replayLevels', 'fromFirstLevelBtn']]
            });
        } else if (gameState.story) {
            card(ctx, W, H, unit, { heading: levelName(), lines: [inLanguage(gameState.currentLevel?.story)], buttons: [['resume', 'resumeBtn']], wide: true, story: true });
        } else if (gameState.paused && !gameState.info) {
            card(ctx, W, H, unit, { heading: getPlatformerText('pausedTitle'), lines: [getPlatformerText('scoreAndBest', { score: gameState.score, best: Math.max(bestScore(), gameState.score) })], buttons: [['resume', 'resumeBtn'], ['again', 'startAgainBtn'], ...(gameState.canFullScreen ? [['fullScreen', 'fullScreenBtn']] : [])] });
        } else {
            let y = drawStatus(ctx, W, unit) + 10;
            const { milestoneBanner: banner, hint } = gameState;
            if (gameState.intro > 0) drawIntro(ctx, W, H);
            else {
                if (banner) y = message(ctx, W, y, banner.text, { sub: banner.subText, edge: banner.type === 'danger' ? colors.danger : colors.moss }) + 8;
                const words = gameState.reading > 0 && inLanguage(gameState.inscription);
                if (words) message(ctx, W, y, words, { edge: colors.brass, opacity: Math.min(1, gameState.reading / 30) });
                else if (hint) message(ctx, W, y, getPlatformerText(hint.key, KEY_NAMES[gameState.controls]), { opacity: Math.min(1, hint.timer / 40) });
            }
        }
    });
}

/** One line on an empty page, before there is a game. */
export function drawNotice(ctx, width, height, text) {
    readColors();
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--g-bg').trim() || '#FAFAF6';
    ctx.fillRect(0, 0, width, height);
    inPixels(ctx, width, height, (W, H) => {
        write(ctx, text, W / 2, H / 2 - 12, { size: 18, weight: 600, align: 'center', color: colors.ink, room: W - 32 });
        rule(ctx, W / 2, H / 2 + 14);
    });
}
