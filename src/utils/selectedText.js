// Text selected in a PDF, made ready to look up, translate or read aloud.

/** The selection as one paragraph: lines joined, and words split over two lines put back together. */
export const tidySelection = (text) => String(text || '')
    .replace(/\u00ad\s*/g, '')
    .replace(/(\p{Ll})[-\u2010]\s*\n\s*(\p{Ll})/gu, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();

/** The word or short phrase to look up, or '' when more than that is selected. */
export const wordToLookUp = (text) => {
    const word = text.replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, '');
    return word.length <= 60 && word.split(' ').length <= 4 && !/[.,;:!?।()[\]]/.test(word) ? word : '';
};

const SCRIPTS = [
    ['kn', /\p{Script=Kannada}/gu],
    ['hi', /\p{Script=Devanagari}/gu],
    ['te', /\p{Script=Telugu}/gu],
    ['ta', /\p{Script=Tamil}/gu],
    ['ml', /\p{Script=Malayalam}/gu],
    ['bn', /\p{Script=Bengali}/gu],
    ['ur', /\p{Script=Arabic}/gu],
    ['ja', /[\p{Script=Hiragana}\p{Script=Katakana}]/gu],
    ['zh', /\p{Script=Han}/gu],
    ['ru', /\p{Script=Cyrillic}/gu],
    ['en', /\p{Script=Latin}/gu],
];

/** The language to read text aloud in, by the script most of it is written in. */
export const languageOf = (text) => SCRIPTS
    .map(([language, letters]) => [language, (text.match(letters) || []).length])
    .reduce((best, one) => (one[1] > best[1] ? one : best), ['en', 0])[0];

/** Pieces of at most `most` characters, cut after a sentence where possible, else after a word. */
export const inPieces = (text, most) => {
    const pieces = [];
    let rest = text.trim();
    while (rest.length > most) {
        const start = rest.slice(0, most + 1);
        const sentence = Math.max(...['. ', '? ', '! ', '। ', '; '].map((end) => start.lastIndexOf(end) + 1));
        const at = sentence > most / 4 ? sentence : start.lastIndexOf(' ') > 0 ? start.lastIndexOf(' ') : most;
        pieces.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
    }
    if (rest) pieces.push(rest);
    return pieces;
};

/** A Markdown note that quotes the text and links to where it is from. */
export const quoteNote = (text, source, address) => {
    const short = text.length <= 60 ? text : `${text.slice(0, 60).replace(/\s+\S*$/, '')}…`;
    return { title: short, content: `> ${text}\n\n[${source.replace(/([[\]\\])/g, '\\$1')}](${address})` };
};
