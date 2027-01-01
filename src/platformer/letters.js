// Kannada letters cut in stone, in dots. Small ones for the lines of an inscription, and the word that opens most of them.
const LETTERS = {
    ಕ: ['...l.', 'lllll', '..l..', '.lll.', 'l.l.l', '.l.l.'],
    ಗ: ['...l.', '.lll.', 'l...l', 'l...l', 'l...l', 'l...l'],
    ದ: ['...l.', 'lllll', 'l....', 'l...l', 'l.l.l', '.l.l.'],
    ನ: ['...l.', 'lllll', '....l', '.ll.l', 'l.l.l', 'l..l.'],
    ಬ: ['.l...', 'l.ll.', 'l...l', 'l...l', 'l.l.l', '.l.l.'],
    ರ: ['...l.', '.lll.', 'l...l', 'l...l', 'l...l', '.lll.'],
    ವ: ['...l.', 'lllll', '....l', 'l...l', 'l.l.l', '.l.l.']
};
// ಶ್ರೀ
const SHRI = [
    '.llll........', '.l..ll.......', '.l.l.l.......', '.lll.l....ll.', '.lllll...l.ll', 'll..ll..ll..l', '..ll.l..ll..l',
    'll...l..llll.', 'l....l..ll...', 'l....l...l...', 'llllll.l..lll', '.......l.....', '......ll.....', '.llllll......'
];

const stamp = (g, color, rows, x, y) => {
    g.fillStyle = color;
    rows.forEach((row, r) => [...row].forEach((dot, c) => { if (dot === 'l') g.fillRect(x + c, y + r, 1, 1); }));
};

/** A word in small letters, each 5 dots wide and 6 high, with one between them. */
export const carve = (g, color, word, x, y) => [...word].forEach((letter, i) => stamp(g, color, LETTERS[letter], x + i * 6, y));
/** 13 dots wide and 14 high. */
export const carveShri = (g, color, x, y) => stamp(g, color, SHRI, x, y);
