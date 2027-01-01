// Tools for pixel art. Everything in the world is drawn at 16 dots to a block, on small canvases that
// are kept, and only then blown up (view.js). Sizes here are always in those dots.
export const ART = 16;

export function canvasOf(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
}

/** The same number between 0 and 1 for the same input, every time. */
export function hash(x, y = 0, seed = 0) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const kept = new Map();

/** Draws a sprite the first time it is asked for, and hands back the same one after that. */
export function sprite(key, width, height, draw) {
    let canvas = kept.get(key);
    if (!canvas) {
        canvas = canvasOf(width, height);
        draw(canvas.getContext('2d'), canvas);
        kept.set(key, canvas);
    }
    return canvas;
}

/** A sprite written as rows of characters, each standing for a colour; anything else is see-through. */
export const spriteOf = (key, rows, colors) => sprite(key, Math.max(...rows.map((r) => r.length)), rows.length, (g) => {
    rows.forEach((row, y) => [...row].forEach((char, x) => {
        if (!colors[char]) return;
        g.fillStyle = colors[char];
        g.fillRect(x, y, 1, 1);
    }));
});

/** A round blob with hard edges. */
export function ball(g, color, cx, cy, r) {
    g.fillStyle = color;
    for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) {
        const half = Math.sqrt(r * r - y * y);
        if (!(half >= 0.4)) continue;
        const from = Math.round(cx - half);
        g.fillRect(from, Math.round(cy + y), Math.max(1, Math.round(cx + half) - from), 1);
    }
}

/** Soft light round a point, in rings that run into each other in a pattern of dots. rgb: '255, 190, 90'. */
export function glow(g, rgb, cx, cy, r, strength) {
    const steps = 6;
    const picture = sprite(`glow|${rgb}|${r}|${strength}`, r * 2, r * 2, (to) => {
        for (let y = 0; y < r * 2; y++) {
            for (let x = 0; x < r * 2; x++) {
                const near = 1 - Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
                if (near <= 0) continue;
                const step = Math.floor(near * near * steps + ((x + y) % 2 ? 0.25 : 0.75));
                if (!step) continue;
                to.fillStyle = `rgba(${rgb}, ${((step / steps) * strength).toFixed(3)})`;
                to.fillRect(x, y, 1, 1);
            }
        }
    });
    g.drawImage(picture, Math.round(cx) - r, Math.round(cy) - r);
}

/** A filled shape with hard edges. */
export function shape(g, color, points) {
    g.fillStyle = color;
    const ys = points.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
        const cuts = [];
        points.forEach(([x1, y1], i) => {
            const [x2, y2] = points[(i + 1) % points.length];
            const mid = y + 0.5;
            if ((y1 <= mid) !== (y2 <= mid)) cuts.push(x1 + ((mid - y1) / (y2 - y1)) * (x2 - x1));
        });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
            const from = Math.round(cuts[i]);
            g.fillRect(from, y, Math.max(1, Math.round(cuts[i + 1]) - from), 1);
        }
    }
}

/** The sprite in one flat colour. */
export const flat = (key, source, color) => sprite(`${key}|${color}`, source.width, source.height, (g) => {
    g.drawImage(source, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, source.width, source.height);
});

/** Puts a line one dot thick round what has been drawn so far. */
export function outline(g, canvas, color, square = false) {
    const copy = canvasOf(canvas.width, canvas.height);
    const c = copy.getContext('2d');
    c.drawImage(canvas, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, copy.width, copy.height);
    g.globalCompositeOperation = 'destination-over';
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) if (square || (dx === 0) !== (dy === 0)) g.drawImage(copy, dx, dy);
    }
    g.globalCompositeOperation = 'source-over';
}
