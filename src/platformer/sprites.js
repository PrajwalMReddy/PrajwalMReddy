// The player, the bugs and the pieces of a level, drawn in world coordinates.
import { gameState, player, TILE_SIZE } from './model.js';
import { isSolid } from './tiles.js';

const OUTLINE = '#1a1020';
const POWER_COLORS = { bomb: '#fb923c', spear: '#fde68a', drill: '#a3e635', shield: '#22d3ee', magnet: '#f472b6', rush: '#facc15' };

function polygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
}

function drawSpear(ctx, x, y, w, h, dir) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d6a15c';
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    const tip = dir > 0 ? x + w : x;
    polygon(ctx, '#f1f5f9', [[tip - dir * w * 0.28, y - h * 0.7], [tip + dir * 2, y + h / 2], [tip - dir * w * 0.28, y + h * 1.7]]);
}

function drawBomb(ctx, cx, cy, r, lit) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = lit ? '#fde047' : '#fb923c';
    ctx.fillRect(cx + r * 0.4, cy - r * 1.5, r * 0.45, r * 0.45);
}

function drawBarrel(ctx, x, y, w, h, lit) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + w * 0.06, y, w * 0.88, h);
    ctx.fillStyle = lit && Math.floor(gameState.levelFrames / 4) % 2 ? '#fef08a' : '#dc2626';
    ctx.fillRect(x + w * 0.06 + 2, y + 2, w * 0.88 - 4, h - 4);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x + w * 0.06, y + h * 0.2, w * 0.88, h * 0.08);
    ctx.fillRect(x + w * 0.06, y + h * 0.74, w * 0.88, h * 0.08);
    polygon(ctx, '#fde047', [[x + w / 2, y + h * 0.32], [x + w * 0.68, y + h * 0.66], [x + w * 0.32, y + h * 0.66]]);
}

function drawCrate(ctx, x, y, ts) {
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

function drawEarth(ctx, x, y, ts, seed) {
    ctx.fillStyle = '#5b3d26';
    ctx.fillRect(x, y, ts, ts);
    ctx.fillStyle = '#80583a';
    ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
    for (let i = 0; i < 5; i++) {
        const at = (seed * 37 + i * 53) % 80;
        ctx.fillStyle = i % 2 ? '#5b3d26' : '#a8794f';
        ctx.fillRect(x + ts * (0.08 + (at % 9) / 11), y + ts * (0.1 + ((at * 7) % 9) / 11), ts * 0.12, ts * 0.09);
    }
}

function drawCracks(ctx, x, y) {
    const ts = TILE_SIZE;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const line of [[[0.1, 0.2], [0.45, 0.45], [0.35, 0.9]], [[0.45, 0.45], [0.9, 0.3]], [[0.4, 0.68], [0.8, 0.85]]]) {
        line.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * ts, y + py * ts) : ctx.moveTo(x + px * ts, y + py * ts)));
    }
    ctx.stroke();
}

function drawSteel(ctx, x, y) {
    const ts = TILE_SIZE;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x, y, ts, ts);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 1, y + 1, ts - 2, ts * 0.12);
    ctx.fillStyle = '#475569';
    for (const px of [0.14, 0.76]) for (const py of [0.2, 0.76]) ctx.fillRect(x + px * ts, y + py * ts, ts * 0.1, ts * 0.1);
}

function drawStone(ctx, x, y) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
}

function drawBlock(ctx, char, x, y, seed, lit) {
    const ts = TILE_SIZE;
    if (char === 'X') drawCrate(ctx, x, y, ts);
    else if (char === '%') drawEarth(ctx, x, y, ts, seed);
    else if (char === 'O') drawBarrel(ctx, x, y, ts, ts, lit);
    else if (char === 'M') drawSteel(ctx, x, y);
    else drawStone(ctx, x, y);
}

function drawPlatform(ctx, p) {
    if (p.gone) return;
    if (p.box === 'spear') {
        // Blinks before it drops
        if (p.left < 90 && Math.floor(p.left / 8) % 2) return;
        drawSpear(ctx, p.x, p.y, p.width, p.height, p.dir);
        return;
    }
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
    } else if (item.kind === 'bomb') {
        drawBomb(ctx, cx, cy + u * 0.2, u * 0.85, false);
    } else if (item.kind === 'spear') {
        drawSpear(ctx, cx - u * 1.2, cy - u * 0.15, u * 2.4, u * 0.35, 1);
    } else if (item.kind === 'drill') {
        polygon(ctx, color, [[cx - u, cy - u * 0.8], [cx + u * 1.2, cy], [cx - u, cy + u * 0.8]]);
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(cx - u * 0.5, cy - u * 0.6, u * 0.2, u * 1.2);
        ctx.fillRect(cx + u * 0.05, cy - u * 0.4, u * 0.2, u * 0.8);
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
    const grid = gameState.currentLevel?.ground || [];
    const first = Math.max(0, Math.floor(gameState.cameraX / ts) - 1);
    const last = Math.min(gameState.levelWidth, first + Math.ceil(ctx.canvas.width / ts) + 3);
    grid.forEach((row, r) => {
        if ((r + 1) * ts < gameState.cameraY || r * ts > gameState.cameraY + ctx.canvas.height) return;
        for (let c = first; c < last; c++) {
            if (row[c] === '#' && gameState.damage.has(`${c},${r}`)) drawCracks(ctx, c * ts, r * ts);
            if (row[c] === '#' || !isSolid(row[c])) continue;
            drawBlock(ctx, row[c], c * ts, r * ts, c * 7 + r, row[c] === 'O' && gameState.fuses.some((f) => f.c === c && f.r === r));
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

    for (const b of gameState.falling) if (onScreen(b)) drawBlock(ctx, b.char, b.x, b.y, b.c, false);
    for (const t of gameState.thrown) {
        if (t.kind === 'spear') drawSpear(ctx, t.x, t.y, t.width, t.height, Math.sign(t.vx));
        else if (t.kind === 'barrel') drawBarrel(ctx, t.x, t.y, t.width, t.height, true);
        else drawBomb(ctx, t.x + t.width / 2, t.y + t.height / 2, t.width / 2, Math.floor(t.steps / 5) % 2 === 0);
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

    if (player.drillTimer > 0) {
        const spin = (gameState.levelFrames % 6) * h * 0.03;
        const cy = player.y + player.height / 2;
        const f = player.facing;
        const nose = cx + f * w * 0.5;
        polygon(ctx, '#e2e8f0', [[nose, cy - h * 0.38], [nose + f * w * 0.8, cy], [nose, cy + h * 0.38]]);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(nose + f * w * 0.2 - 2, cy - h * 0.2 + spin, 4, h * 0.25);
    }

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
