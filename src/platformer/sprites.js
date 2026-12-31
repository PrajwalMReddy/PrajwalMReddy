// The player, the bugs and the pieces of a level, drawn in world coordinates.
import { gameState, player, TILE_SIZE } from './model.js';

const OUTLINE = '#1a1020';
const POWER_COLORS = { shield: '#22d3ee', magnet: '#f472b6', rush: '#facc15' };

function polygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
}

function drawPlatform(ctx, p) {
    if (p.gone) return;
    const wobble = p.timer ? Math.sin(p.timer * 2) * 2 : 0;
    const color = { fixed: '#a9713c', crumble: '#c08552', sideways: '#38bdf8', lift: '#a78bfa' }[p.box];
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(p.x + wobble, p.y, p.width, p.height);
    ctx.fillStyle = color;
    ctx.fillRect(p.x + 2 + wobble, p.y + 2, p.width - 4, p.height - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(p.x + 2 + wobble, p.y + 2, p.width - 4, 2);
    if (p.box === 'crumble') {
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(p.x + p.width * 0.4 + wobble, p.y + 2, 2, p.height * 0.6);
        ctx.fillRect(p.x + p.width * 0.65 + wobble, p.y + p.height * 0.4, 2, p.height * 0.5);
    }
}

function drawItem(ctx, item) {
    const ts = TILE_SIZE;
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(gameState.levelFrames / 14 + item.c) * 3;
    const r = item.width / 2;

    if (item.kind === 'checkpoint') {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(item.x + ts * 0.2, item.y - ts * 0.3, 4, ts * 1.3);
        const color = item.reached ? '#4ade80' : '#94a3b8';
        const flagY = item.y - ts * 0.3;
        ctx.fillStyle = color;
        ctx.fillRect(item.x + ts * 0.2 + 4, flagY, ts * 0.55, ts * 0.38);
        return;
    }
    if (item.kind === 'gem') {
        polygon(ctx, OUTLINE, [[cx, cy - r - 3], [cx + r + 3, cy], [cx, cy + r + 3], [cx - r - 3, cy]]);
        polygon(ctx, '#c084fc', [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
        polygon(ctx, '#f3e8ff', [[cx, cy - r], [cx + r * 0.4, cy], [cx, cy + r * 0.3], [cx - r * 0.4, cy]]);
        return;
    }

    // Power-ups: a bubble with a sign in it
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = POWER_COLORS[item.kind];
    ctx.lineWidth = 3;
    ctx.stroke();
    const color = POWER_COLORS[item.kind];
    const u = r * 0.55;
    if (item.kind === 'shield') {
        polygon(ctx, color, [[cx - u, cy - u], [cx + u, cy - u], [cx + u, cy + u * 0.2], [cx, cy + u * 1.1], [cx - u, cy + u * 0.2]]);
    } else if (item.kind === 'rush') {
        polygon(ctx, color, [[cx + u * 0.3, cy - u * 1.2], [cx - u * 0.8, cy + u * 0.2], [cx, cy + u * 0.2], [cx - u * 0.3, cy + u * 1.2], [cx + u * 0.8, cy - u * 0.2], [cx, cy - u * 0.2]]);
    } else {
        ctx.lineWidth = u * 0.6;
        ctx.beginPath();
        ctx.arc(cx, cy - u * 0.1, u * 0.75, 0, Math.PI);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - u * 1.05, cy - u * 0.9, u * 0.6, u * 0.6);
        ctx.fillRect(cx + u * 0.45, cy - u * 0.9, u * 0.6, u * 0.6);
    }
}

export function drawPieces(ctx, onScreen) {
    const ts = TILE_SIZE;
    const grid = gameState.currentLevel?.grid || [];
    const first = Math.max(0, Math.floor(gameState.cameraX / ts) - 1);
    const last = Math.min(gameState.levelWidth, first + Math.ceil(ctx.canvas.width / ts) + 3);
    grid.forEach((row, r) => {
        for (let c = first; c < last; c++) {
            if (row[c] !== 'X') continue;
            const x = c * ts;
            const y = r * ts;
            ctx.fillStyle = OUTLINE;
            ctx.fillRect(x, y, ts, ts);
            ctx.fillStyle = '#b7793f';
            ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
            ctx.strokeStyle = '#6b4220';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 5, y + 5, ts - 10, ts - 10);
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 6);
            ctx.lineTo(x + ts - 6, y + ts - 6);
            ctx.stroke();
        }
    });

    for (const p of gameState.platforms) if (onScreen(p)) drawPlatform(ctx, p);

    for (const s of gameState.spikes) {
        if (!onScreen(s)) continue;
        for (let i = 0; i < 3; i++) {
            const w = s.width / 3;
            const x = s.x + i * w;
            polygon(ctx, OUTLINE, [[x, s.y + s.height], [x + w / 2, s.y - 2], [x + w, s.y + s.height]]);
            polygon(ctx, '#e2e8f0', [[x + 3, s.y + s.height], [x + w / 2, s.y + 5], [x + w - 3, s.y + s.height]]);
        }
    }

    for (const s of gameState.springs) {
        if (!onScreen(s)) continue;
        const up = s.push > 0 ? ts * 0.35 : 0;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(s.x + s.width * 0.2, s.y - up, s.width * 0.6, s.height + up);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
            ctx.lineTo(s.x + s.width * (i % 2 ? 0.7 : 0.3), s.y + s.height - ((s.height + up) * i) / 4);
        }
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(s.x, s.y - up, s.width, ts * 0.14);
    }

    for (const item of gameState.items) if (onScreen(item)) drawItem(ctx, item);
}

const BUG_COLORS = { walker: '#e53e3e', flyer: '#a855f7', charger: '#f59e0b', spiky: '#64748b' };

export function drawEnemy(ctx, enemy) {
    const { x, y, width: w, height: h, kind, dir } = enemy;
    const warning = enemy.charge > 60;
    const jitter = warning ? Math.sin(enemy.charge * 3) * 2 : 0;
    const bx = x + jitter;

    if (kind === 'flyer') {
        const flap = Math.sin(enemy.timer * 0.6) * h * 0.25;
        ctx.fillStyle = 'rgba(243, 232, 255, 0.85)';
        ctx.fillRect(bx - w * 0.25, y + h * 0.15 + flap, w * 0.35, h * 0.3);
        ctx.fillRect(bx + w * 0.9, y + h * 0.15 + flap, w * 0.35, h * 0.3);
    }
    if (kind === 'spiky') {
        for (let i = 0; i < 3; i++) {
            const sx = bx + (w * i) / 3;
            polygon(ctx, '#f1f5f9', [[sx, y + h * 0.3], [sx + w / 6, y - h * 0.22], [sx + w / 3, y + h * 0.3]]);
        }
    }

    ctx.fillStyle = OUTLINE;
    ctx.fillRect(bx, y, w, h);
    ctx.fillStyle = BUG_COLORS[kind];
    ctx.fillRect(bx + 2, y + 2, w - 4, h - 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(bx + 2, y + h * 0.65, w - 4, h * 0.35 - 2);

    // Legs
    if (kind !== 'flyer') {
        const step = Math.sin(gameState.levelFrames * (enemy.charge > 0 ? 0.6 : 0.25)) * 3;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(bx + w * 0.15 + step, y + h - 4, w * 0.2, 4);
        ctx.fillRect(bx + w * 0.65 - step, y + h - 4, w * 0.2, 4);
    }

    const eye = Math.max(4, w * 0.2);
    const ex = bx + (dir > 0 ? w * 0.45 : w * 0.1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex, y + h * 0.25, eye, eye);
    ctx.fillRect(ex + eye * 1.5, y + h * 0.25, eye, eye);
    ctx.fillStyle = OUTLINE;
    const pupil = dir > 0 ? eye * 0.5 : 0;
    ctx.fillRect(ex + pupil, y + h * 0.25 + eye * 0.3, eye * 0.5, eye * 0.5);
    ctx.fillRect(ex + eye * 1.5 + pupil, y + h * 0.25 + eye * 0.3, eye * 0.5, eye * 0.5);

    if (warning) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(TILE_SIZE * 0.6)}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('!', x + w / 2, y - 6);
    }
}

export function drawPlayer(ctx) {
    const { power } = gameState;
    if (power.rush === 0 && player.dashTimer === 0 && Math.floor(player.invulnerableTimer / 4) % 2 === 1) return;

    // Stretches when leaping, flattens on landing; the feet stay put
    const stretch = player.dashTimer > 0 ? 0.3 : player.squash;
    const w = player.width * (1 + stretch);
    const h = player.height * (1 - stretch * 0.8);
    const cx = player.x + player.width / 2;
    const x = cx - w / 2;
    const y = player.y + player.height - h;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 2);
    ctx.fillStyle = power.rush > 0 ? `hsl(${(gameState.levelFrames * 12) % 360}, 90%, 55%)` : '#e63946';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(x + 2, y + 2, w - 4, h * 0.12);

    // Legs run with the ground
    const stride = player.onGround ? Math.sin(player.x / (TILE_SIZE * 0.16)) * Math.min(1, Math.abs(player.vx)) * w * 0.12 : w * 0.08;
    ctx.fillStyle = '#5b1220';
    ctx.fillRect(x + w * 0.15 + stride, y + h * 0.85, w * 0.25, h * 0.15);
    ctx.fillRect(x + w * 0.6 - stride, y + h * 0.85, w * 0.25, h * 0.15);

    const eye = w * 0.2;
    const ex = player.facing > 0 ? x + w * 0.42 : x + w * 0.1;
    const blink = gameState.levelFrames % 200 < 6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex, y + h * 0.25, eye, blink ? 2 : eye * 1.2);
    ctx.fillRect(ex + eye * 1.45, y + h * 0.25, eye, blink ? 2 : eye * 1.2);
    if (!blink) {
        ctx.fillStyle = OUTLINE;
        const look = player.facing > 0 ? eye * 0.5 : 0;
        ctx.fillRect(ex + look, y + h * 0.25 + eye * 0.4, eye * 0.5, eye * 0.6);
        ctx.fillRect(ex + eye * 1.45 + look, y + h * 0.25 + eye * 0.4, eye * 0.5, eye * 0.6);
    }

    if (power.shield) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, player.y + player.height / 2, player.height * 0.85, 0, Math.PI * 2);
        ctx.stroke();
    }
}
