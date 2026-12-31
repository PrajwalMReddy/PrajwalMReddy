// Letters for the game: a chunky font of 7 dots for English, the system's font for everything else.
import { gameState } from './model.js';
import { canvasOf } from './pixels.js';

// Five columns a letter, the top dot in the lowest bit
const FONT = {
    '!': '00005F0000', '"': '0007000700', '%': '2313086462', '&': '3649562050', "'": '0000070000', '(': '001C224100',
    ')': '0041221C00', '+': '08083E0808', ',': '0040300000', '-': '0808080800', '.': '0060600000', '/': '2010080402',
    0: '3E5149453E', 1: '00427F4000', 2: '7249494946', 3: '2141494D33', 4: '1814127F10', 5: '2745454539',
    6: '3C4A494931', 7: '4121110907', 8: '3649494936', 9: '464949291E', ':': '0036360000', '=': '1414141414',
    '?': '0201590906', A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941',
    F: '7F09090901', G: '3E41415173', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241',
    L: '7F40404040', M: '7F021C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E',
    R: '7F09192946', S: '2649494932', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F',
    X: '6314081463', Y: '0304780403', Z: '6159494D43', '[': '007F414100', ']': '0041417F00', '|': '00007F0000',
    '×': '2214081422', '•': '00081C0800', '…': '4000400040', '♥': '0E1F3E1F0E'
};
const columns = {};
for (const [char, hex] of Object.entries(FONT)) {
    const all = hex.match(/../g).map((h) => parseInt(h, 16));
    while (all[0] === 0) all.shift();
    while (all[all.length - 1] === 0) all.pop();
    columns[char] = all;
}

const inFont = (text) => [...text].every((char) => char === ' ' || columns[char]);
const kept = new Map();
export const systemFont = "'Anek Kannada', 'Nirmala UI', 'Noto Sans Kannada', 'Segoe UI', Tahoma, sans-serif";

function dots(g, text, color, gap = 1) {
    g.fillStyle = color;
    let x = 0;
    for (const char of text) {
        const cols = columns[char];
        if (cols) cols.forEach((bits, i) => { for (let y = 0; y < 7; y++) if (bits & (1 << y)) g.fillRect(x + i, y, 1, 1); });
        x += (cols ? cols.length : 2) + gap;
    }
}
const dotsWide = (text, gap = 1) => [...text].reduce((w, char) => w + (columns[char] ? columns[char].length : 2) + gap, -gap);

/** Copies a picture around itself, for outlines and the thickness of big letters. */
function stamp(source, color, moves) {
    const out = canvasOf(source.width, source.height);
    const g = out.getContext('2d');
    moves.forEach(([x, y]) => g.drawImage(source, x, y));
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, out.width, out.height);
    return out;
}
const ring = (d) => [[-d, -d], [0, -d], [d, -d], [-d, 0], [d, 0], [-d, d], [0, d], [d, d]];

/**
 * A line of text as a picture: { canvas, width, height, scale }, its size in dots.
 * size: times the 7-dot font. steel: red letters framed in steel, for titles.
 * unit: how many screen pixels make a dot.
 */
export function lettering(text, { size = 1, color = '#ffffff', steel = false, unit = 3 } = {}) {
    const key = `${gameState.lang}|${text}|${size}|${color}|${steel}|${unit}`;
    if (kept.has(key)) return kept.get(key);
    if (kept.size > 400) kept.clear();

    const upper = text.toUpperCase();
    const own = gameState.lang !== 'kn' && inFont(upper);
    const pad = steel ? 5 : 2;
    let fine = 1; // picture pixels to a dot
    let base;
    if (own) {
        // Titles are heavier, with room for their frames
        const gap = steel ? 2 : 1;
        base = canvasOf(dotsWide(upper, gap) * size + pad * 2, 7 * size + pad * 2);
        const g = base.getContext('2d');
        g.translate(pad, pad);
        g.scale(size, size);
        dots(g, upper, color, gap);
        if (steel && size > 1) {
            g.translate(1 / size, 0);
            dots(g, upper, color, gap);
        }
    } else {
        // Letters with finer shapes: big ones still show their dots, small ones stay easy to read
        fine = steel ? Math.max(1.5, unit / 2) : unit;
        const font = `bold ${Math.round(size * 9.5 * fine)}px ${systemFont}`;
        const probe = canvasOf(1, 1).getContext('2d');
        probe.font = font;
        base = canvasOf(probe.measureText(text).width + pad * 2 * fine, size * 18 * fine + pad * 2 * fine);
        const g = base.getContext('2d');
        g.font = font;
        g.textBaseline = 'middle';
        g.fillStyle = color;
        g.fillText(text, pad * fine, base.height / 2);
        if (steel) {
            const image = g.getImageData(0, 0, base.width, base.height);
            for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 110 ? 255 : 0;
            g.putImageData(image, 0, 0);
        }
    }

    const out = canvasOf(base.width, base.height);
    const g = out.getContext('2d');
    const d = own ? 1 : Math.max(1, Math.round(fine));
    if (steel) {
        const face = canvasOf(base.width, base.height);
        const f = face.getContext('2d');
        f.drawImage(base, 0, 0);
        f.globalCompositeOperation = 'source-in';
        f.fillStyle = '#c1121a';
        f.fillRect(0, 0, face.width, face.height);
        f.globalCompositeOperation = 'source-atop';
        f.fillStyle = '#ef3b32';
        f.fillRect(0, 0, face.width, face.height * 0.48);
        f.fillStyle = '#ff8a70';
        f.fillRect(0, 0, face.width, pad * fine + d);
        const framed = stamp(base, '#d5dae1', [...ring(d), [0, 0]]);
        const around = stamp(framed, '#17090d', [...ring(d), [0, 0]]);
        g.drawImage(stamp(around, '#17090d', [[0, 2 * d], [0, 3 * d]]), 0, 0);
        g.drawImage(stamp(framed, '#6b1015', [[0, d], [0, 2 * d]]), 0, 0);
        g.drawImage(around, 0, 0);
        g.drawImage(framed, 0, 0);
        g.drawImage(face, 0, 0);
    } else {
        g.drawImage(stamp(base, '#0c0a12', ring(d)), 0, 0);
        g.drawImage(base, 0, 0);
    }
    const made = { canvas: out, width: out.width / fine, height: out.height / fine, pad };
    kept.set(key, made);
    return made;
}

/** Writes text with its middle line at y. Coordinates in dots. align: 'left', 'center' or 'right'. room: the most it may take. */
export function write(ctx, text, x, y, { align = 'left', room = Infinity, ...style } = {}) {
    if (!text) return 0;
    const made = lettering(text, style);
    const shrink = Math.min(1, room / (made.width - made.pad * 2));
    const w = made.width * shrink;
    const h = made.height * shrink;
    const pad = made.pad * shrink;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w + pad : x - pad;
    ctx.drawImage(made.canvas, Math.round(left), Math.round(y - h / 2), w, h);
    return w - pad * 2;
}

export const widthOf = (text, style) => {
    const made = lettering(text, style);
    return made.width - made.pad * 2;
};

/** Breaks a sentence into lines that fit. */
export function wrap(text, room, style) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
        const longer = line ? `${line} ${word}` : word;
        if (line && widthOf(longer, style) > room) {
            lines.push(line);
            line = word;
        } else line = longer;
    }
    return line ? [...lines, line] : lines;
}
