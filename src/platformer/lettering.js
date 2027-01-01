// Words in the game, in the site's own font.
const FAMILY = "'Anek Latin', 'Anek Kannada', 'Nirmala UI', 'Segoe UI', sans-serif";

/** The canvas doesn't wait for fonts, so they are asked for before anything is written. */
export function loadFonts() {
    for (const weight of [500, 600]) {
        document.fonts?.load(`${weight} 16px 'Anek Latin'`, 'A').catch(() => {});
        document.fonts?.load(`${weight} 16px 'Anek Kannada'`, 'ಅ').catch(() => {});
    }
}

const setFont = (ctx, size, weight) => { ctx.font = `${weight} ${size}px ${FAMILY}`; };

export function widthOf(ctx, text, { size = 15, weight = 500 } = {}) {
    setFont(ctx, size, weight);
    return ctx.measureText(text).width;
}

/** Cuts a line that is too long. */
export function shorten(ctx, text, room, style) {
    if (widthOf(ctx, text, style) <= room) return text;
    let cut = [...text];
    while (cut.length > 1 && widthOf(ctx, `${cut.join('')}…`, style) > room) cut = cut.slice(0, -1);
    return `${cut.join('').trimEnd()}…`;
}

/** Writes a line with its middle at y. halo: a dark edge, for words over the world. */
export function write(ctx, text, x, y, { size = 15, weight = 500, color, align = 'left', room = Infinity, halo = false } = {}) {
    const line = shorten(ctx, String(text), room, { size, weight });
    setFont(ctx, size, weight);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (halo) {
        ctx.lineWidth = size / 5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(10, 20, 22, 0.85)';
        ctx.strokeText(line, x, y + 1);
    }
    ctx.fillStyle = color;
    ctx.fillText(line, x, y + 1);
    return ctx.measureText(line).width;
}

/** Breaks a sentence into lines that fit. A [key] stays in one piece, and so does what stands between wide gaps. */
export function wrap(ctx, text, room, style) {
    const lines = [];
    let line = '';
    const parts = text.split(/ {3,}/);
    const gap = parts.length > 1 ? '     ' : ' ';
    for (const word of parts.length > 1 ? parts : text.match(/\[[^\]]*\]\S*|\S+/g) || []) {
        const longer = line ? `${line}${gap}${word}` : word;
        if (line && widthOf(ctx, longer, style) > room) {
            lines.push(line);
            line = word;
        } else line = longer;
    }
    return line ? [...lines, line] : lines;
}
