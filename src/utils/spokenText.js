/**
 * Turns the text of a PDF's pages into the sentences to read aloud. Page numbers and running headers are
 * left out, words split over two lines are put back together, and a sentence that goes on over the page is
 * read whole, with the page it starts on.
 *
 * Every sentence remembers where it stands in the page, so that it can be marked while it is read:
 * ranges: [[page, first item, from, last item, to], …], where an item is one of pdf.js's text items.
 */
const LONGEST = 280; // characters; the voices cut off much longer sentences
const FEWEST_KANNADA = 12; // letters, in a page of English; fewer are most likely a scan that was misread
const REPEATS = 3; // pages with the same first or last line, for it to be a running header
const BIG_GAP = 1.6; // times the usual distance between lines
const OTHER_SIZE = 1.2;

const ENDS = /[.!?।…:]["'”’»)\]]*$/;
const HYPHEN = /[\p{L}][-\u2010\u00ad]$/u;
const ABBREVIATION = /(?:^|[\s(“"'])(?:Mr|Mrs|Ms|Dr|St|Prof|Sr|Jr|vs|cf|ca|Fig|No|Nos|Vol|pp?|ed|eds|e\.g|i\.e|[A-Z])\.["'”’)]*\s*$/;

const KANNADA = /\p{Script=Kannada}/gu;
const LATIN = /\p{Script=Latin}/gu;
const LETTERS = /\p{L}/gu;
const count = (text, letters) => (text.match(letters) || []).length;

/** 'en', 'kn', or null for a language there is no voice for. */
export function voiceLanguage(text) {
    const kannada = count(text, KANNADA);
    const latin = count(text, LATIN);
    if (Math.max(kannada, latin) * 2 < count(text, LETTERS)) return null;
    return kannada > latin ? 'kn' : 'en';
}

/** A page's lines: [{ parts: [{ item, text }], y, size }], from pdf.js's text items. */
export function toLines(items) {
    const lines = [];
    let parts = [];
    let place = null;
    const close = () => {
        if (parts.some(({ text }) => text.trim())) lines.push({ parts, ...place });
        parts = [];
        place = null;
    };
    items.forEach(({ str, transform, hasEOL }, item) => {
        if (str) parts.push({ item, text: str });
        if (str.trim() && !place) place = { y: transform[5], size: Math.hypot(transform[2], transform[3]) };
        if (hasEOL) close();
    });
    close();
    return lines;
}

const textOf = (line) => line.parts.map(({ text }) => text).join('').replace(/\s+/g, ' ').trim();
const withoutDigits = (text) => text.toLowerCase().replace(/[\p{Nd}\s]+/gu, ' ').trim();
const numberIn = (text) => (/^\s*\d{1,4}\s*$/.test(text) ? Number(text) : null);
const edgesOf = (lines) => [...new Set([lines[0], lines[lines.length - 1]])].filter(Boolean);

/**
 * What repeats from page to page. pages: Map of page number → lines.
 * headers: Set of repeated lines without their numbers. offset: the PDF's page number less the printed one.
 */
export function findRepeats(pages) {
    const lines = new Map();
    const offsets = new Map();
    const add = (counts, key) => counts.set(key, (counts.get(key) || 0) + 1);
    pages.forEach((page, n) => {
        new Set(edgesOf(page).map((line) => withoutDigits(textOf(line)))).forEach((text) => text && add(lines, text));
        const numbers = page.flatMap(({ parts }) => parts.map(({ text }) => numberIn(text))).filter((number) => number !== null);
        new Set(numbers).forEach((number) => add(offsets, n - number));
    });
    const [offset, times] = [...offsets].reduce((best, one) => (one[1] > best[1] ? one : best), [null, 0]);
    return {
        headers: new Set([...lines].filter(([, n]) => n >= REPEATS).map(([text]) => text)),
        offset: times >= REPEATS ? offset : null,
    };
}

/** The page's paragraphs: [{ text, from }], where from[i] is [item, offset] of the character text[i]. */
function toParagraphs(lines, n, { headers, offset }) {
    const edges = new Set(edgesOf(lines));
    const printed = offset === null ? null : n - offset;
    const kept = lines
        .filter((line) => !(edges.has(line) && (numberIn(textOf(line)) !== null || headers.has(withoutDigits(textOf(line))))))
        // The number may also stand at the end of some other line, in the margin
        .map((line) => ({ ...line, parts: line.parts.filter(({ text }) => printed === null || numberIn(text) !== printed) }))
        .filter((line) => textOf(line));

    const gaps = kept.slice(1).map((line, i) => kept[i].y - line.y).filter((gap) => gap > 0).sort((a, b) => a - b);
    const usual = gaps[Math.floor(gaps.length / 2)] || 0;
    const paragraphs = [];
    let current = null;
    const push = (char, from) => {
        const space = /\s/.test(char);
        if (space && (!current.text || current.text.endsWith(' '))) return;
        // A ligature is one character of the page and several here
        [...(space ? ' ' : char.normalize('NFKC'))].forEach((one) => {
            current.text += one;
            for (let i = 0; i < one.length; i++) current.from.push(from);
        });
    };
    kept.forEach((line, i) => {
        const before = kept[i - 1];
        const ratio = before ? Math.max(line.size, before.size) / (Math.min(line.size, before.size) || 1) : 1;
        if (!before || before.y - line.y > usual * BIG_GAP || ratio > OTHER_SIZE) {
            current = { text: '', from: [] };
            paragraphs.push(current);
        } else if (HYPHEN.test(current.text.trimEnd()) && /^\s*\p{Ll}/u.test(textOf(line))) {
            const at = current.text.trimEnd().length - 1;
            current.text = current.text.slice(0, at);
            current.from.length = at;
        } else {
            push(' ', current.from[current.from.length - 1]);
        }
        line.parts.forEach(({ item, text }) => {
            let at = 0;
            for (const char of text) {
                if (char !== '\u00ad' || at < text.length - 1) push(char, [item, at]);
                at += char.length;
            }
        });
    });
    return paragraphs.filter(({ text }) => /[\p{L}\p{N}]/u.test(text));
}

const segmenters = new Map();
function segment(text) {
    const language = voiceLanguage(text) || 'en';
    if (!segmenters.has(language)) segmenters.set(language, new Intl.Segmenter(language, { granularity: 'sentence' }));
    return [...segmenters.get(language).segment(text)].map((part) => part.segment);
}

/** Lengths of the text's sentences, in order. */
function sentenceLengths(text) {
    const lengths = [];
    let open = '';
    segment(text).forEach((part) => {
        if (open && (ABBREVIATION.test(open) || /^\s*\p{Ll}/u.test(part))) {
            open += part;
            lengths[lengths.length - 1] = open.length;
        } else {
            open = part;
            lengths.push(part.length);
        }
    });
    return lengths;
}

/** Where to cut a sentence that is too long: after a pause, else after a word. */
function cutAt(text) {
    const start = text.slice(0, LONGEST);
    const pause = Math.max(...['; ', ': ', ', ', '— ', '– '].map((mark) => start.lastIndexOf(mark) + mark.length - 1));
    if (pause > LONGEST / 3) return pause + 1;
    return start.lastIndexOf(' ') > 0 ? start.lastIndexOf(' ') + 1 : LONGEST;
}

const cut = ({ text, from }, start, end) => ({ text: text.slice(start, end), from: from.slice(start, end) });

const rangeOf = (page, from) => [page, ...from[0], from[from.length - 1][0], from[from.length - 1][1] + 1];

/**
 * lines: Map of page number → toLines() of it, with at least the pages before and after the one asked for.
 * Returns the page's sentences: [{ text, language, ranges, last }], last at the end of a paragraph.
 */
export function sentencesOf(lines, n, repeats) {
    const paragraphs = (page) => (lines.get(page) ? toParagraphs(lines.get(page), page, repeats) : []);
    const own = paragraphs(n);
    const firstLength = (page) => (page.length ? sentenceLengths(page[0].text)[0] : 0);

    /** Whether the end of one page goes on at the start of the next. */
    const goesOn = (page, next) => {
        const end = page[page.length - 1]?.text.trimEnd();
        if (!end || !next.length || ENDS.test(end)) return false;
        const only = next.length === 1 && firstLength(next) === next[0].text.length;
        if (only && !ENDS.test(next[0].text.trimEnd())) return false; // it goes on even further
        return HYPHEN.test(end) || /^\p{Ll}/u.test(next[0].text) || voiceLanguage(next[0].text) === 'kn';
    };

    if (goesOn(paragraphs(n - 1), own)) {
        const taken = firstLength(own);
        own[0] = cut(own[0], taken);
        if (!own[0].text.trim()) own.shift();
    }
    const next = paragraphs(n + 1);
    const carried = own.length && goesOn(own, next) ? cut(next[0], 0, firstLength(next)) : null;

    const inEnglish = voiceLanguage(own.map(({ text }) => text).join(' ')) === 'en';
    const sentences = [];
    own.forEach((paragraph, p) => {
        const isLast = p === own.length - 1;
        let at = 0;
        const lengths = sentenceLengths(paragraph.text);
        lengths.forEach((length, s) => {
            const pieces = [{ page: n, ...cut(paragraph, at, at + length) }];
            at += length;
            if (carried && isLast && s === lengths.length - 1) {
                const end = pieces[0].text.trimEnd();
                if (HYPHEN.test(end)) pieces[0] = { page: n, ...cut(pieces[0], 0, end.length - 1) };
                else pieces[0] = { page: n, text: `${end} `, from: [...pieces[0].from.slice(0, end.length), pieces[0].from[end.length - 1]] };
                pieces.push({ page: n + 1, ...carried });
            }
            let text = pieces.map((piece) => piece.text).join('');
            let from = pieces.flatMap((piece) => piece.from.map((place) => [piece.page, place]));
            while (text.trim()) {
                const end = text.length > LONGEST ? cutAt(text) : text.length;
                const places = from.slice(0, end);
                const spoken = text.slice(0, end).trim();
                const language = voiceLanguage(spoken);
                const misread = inEnglish && language === 'kn' && count(spoken, KANNADA) < FEWEST_KANNADA;
                if (language && !misread && /[\p{L}\p{N}]/u.test(spoken)) {
                    const pages = [...new Set(places.map(([page]) => page))];
                    sentences.push({
                        text: spoken,
                        language,
                        ranges: pages.map((page) => rangeOf(page, places.filter((place) => place[0] === page).map((place) => place[1]))),
                        last: s === lengths.length - 1 && end === text.length,
                    });
                }
                text = text.slice(end);
                from = from.slice(end);
            }
        });
    });
    return sentences;
}

const DIGITS = ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'];

/** The words as the voice should be given them. */
export function forVoice(text, language) {
    if (language === 'kn') {
        // The Kannada voice skips figures, so they are read one by one
        return text
            .replace(/[೦-೯]/g, (digit) => String(digit.charCodeAt(0) - 0x0ce6))
            .replace(/\d+/g, (number) => ` ${[...number].map((digit) => DIGITS[digit]).join(' ')} `)
            .replace(/\s+/g, ' ')
            .trim();
    }
    // References to other works: [11], [3, 7]
    const plain = text.replace(/\s?\[\d+(?:\s*[,–-]\s*\d+)*\]/g, '');
    // A heading in capitals would be spelled out letter by letter
    return /\p{Ll}/u.test(plain) || !/\p{Lu}{2}.*\s/u.test(plain)
        ? plain
        : plain.replace(/\p{L}+/gu, (word) => word[0] + word.slice(1).toLowerCase());
}
