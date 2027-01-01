// scene: { hour, place }, as in light.js.
// How the things in effects.js look.
import { chipColors } from './blocks.js';
import { ball, sprite } from './pixels.js';
import { BUG_CHIPS, bugSprite, drawGhost } from './sprites.js';

/** A fireball at one point of its life: white, yellow and orange, then a grey puff. */
const fireball = (size, stage) => sprite(`fire|${size}|${stage}`, size * 2 + 4, size * 2 + 4, (g) => {
    const c = size + 2;
    const layers = [
        [['#fff2a8', 1], ['#ffffff', 0.7]],
        [['#d9480c', 1], ['#ff8a14', 0.85], ['#ffd21e', 0.62], ['#fff6a0', 0.3]],
        [['#b8380a', 1], ['#f0700e', 0.8], ['#ffb51e', 0.45]],
        [['#3d3a3e', 1], ['#8a2c0c', 0.72], ['#d9580e', 0.4]],
        [['#4d4b50', 1], ['#77757b', 0.75], ['#97959b', 0.35]],
        [['#3f3d42', 1], ['#5d5b61', 0.7]]
    ][stage];
    layers.forEach(([color, part], i) => ball(g, color, c - i * size * 0.09, c - i * size * 0.12, size * part));
});

function drawFire(g, p, x, y) {
    const t = p.age / p.life;
    const stage = t < 0.08 ? 0 : t < 0.34 ? 1 : t < 0.5 ? 2 : t < 0.62 ? 3 : t < 0.84 ? 4 : 5;
    const grow = t < 0.12 ? 0.6 + t * 3.4 : t > 0.7 ? 1 - (t - 0.7) * 2.6 : 1;
    const size = Math.max(1, Math.round(p.size * grow));
    g.drawImage(fireball(size, stage), x - size - 2, y - size - 2);
}

export { drawFire };

const DRAW = {
    chip(g, p, x, y, scene) {
        const colors = p.bug ? BUG_CHIPS[p.bug] : chipColors(p.char, scene);
        if (p.life - p.age < 14 && p.age % 4 < 2) return;
        g.fillStyle = colors[p.pick % colors.length];
        g.fillRect(x, y, p.size, p.size);
    },
    spark(g, p, x, y) {
        g.fillStyle = p.age % 6 < 3 ? '#ffe26a' : p.age > p.life * 0.6 ? '#f0700e' : '#ffb51e';
        g.fillRect(x, y, 1, 1);
        if (p.age < p.life * 0.5) g.fillRect(x - Math.sign(p.vx), y - Math.sign(p.vy), 1, 1);
    },
    flash(g, p, x, y) {
        ball(g, p.age < 3 ? '#ffffff' : '#fff2a8', x, y, p.size * (0.5 + p.age * 0.1));
    },
    body(g, p, x, y) {
        g.save();
        g.translate(x, y);
        g.rotate(Math.floor(p.age / 5) * p.turn * (Math.PI / 2));
        g.drawImage(bugSprite(p.kind, Math.floor(p.age / 3) % 2, false), -12, -14);
        g.restore();
    },
    dust(g, p, x, y) {
        ball(g, '#cbbfae', x, y, p.size * (1 - (p.age / p.life) * 0.7));
    },
    dot(g, p, x, y) {
        if (p.alpha < 0.25) return;
        g.fillStyle = p.color;
        const size = Math.max(1, Math.round(p.size * p.alpha));
        g.fillRect(x, y, size, size);
    }
};

/** Smoke and fire go under chips and sparks. Text is written later, over everything (hud.js). */
export function drawParticles(g, particles, at, scene) {
    const seen = particles.filter((p) => !(p.age < 0) && p.type !== 'text');
    for (const p of seen) {
        if (p.type !== 'ghost') continue;
        g.globalAlpha = p.alpha > 0.3 ? 0.55 : 0.25;
        drawGhost(g, p, at);
        g.globalAlpha = 1;
    }
    const fires = seen.filter((p) => p.type === 'fire').sort((a, b) => b.age / b.life - a.age / a.life);
    for (const p of fires) drawFire(g, p, at(p.x), at(p.y));
    for (const p of seen) if (p.type !== 'fire' && p.type !== 'ghost' && p.type !== 'arm') (DRAW[p.type] || DRAW.dot)(g, p, at(p.x), at(p.y), scene);
}
