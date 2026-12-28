/**
 * Turns the text of a PDF's pages into the sentences to read aloud, as in an audiobook: the running text and its
 * headings. Left out are page numbers, running headers, footnotes and their marks, references, web addresses,
 * tables, captions, the words in charts, equations, and lists of sources, contents and index. Words split over two
 * lines are put back together, and a sentence that goes on over the page is read whole, with the page it starts on.
 *
 * Every sentence remembers where it stands in the page, so that it can be marked while it is read:
 * ranges: [[page, first item, from, last item, to], …], where an item is one of pdf.js's text items.
 */
import { INDIAN, toKannada } from './speech/toKannada.js';

const LONGEST = 280; // characters; the voices cut off much longer sentences
const FEWEST_INDIAN = 12; // letters, in a page of English; fewer are most likely a scan that was misread
const REPEATS = 3; // pages with the same first or last line, for it to be a running header
const FRONT = 10; // the first pages, where a cover can be
const BIG_GAP = 1.5; // times the usual distance between lines

const ENDS = /[.!?।…:]["'”’»)\]]*$/;
const HYPHEN = /[\p{L}][-\u2010\u00ad]$/u;
const ABBREVIATION = /(?:^|[\s(“"'])(?:Mr|Mrs|Ms|Mme|Mlle|Dr|St|Prof|Rev|Gen|Col|Capt|Sr|Jr|vs|cf|ca|al|Figs?|Eqs?|Sec|Ch|No|Nos|Vol|pp?|ed|eds|e\.g|i\.e|[A-Z])\.["'”’)]*\s*$/;

/* What is not read, in a line or paragraph */
const CAPTION = /^(?:F(?:igure|IGURE|ig\.|IG\.)|T(?:able|ABLE)|C(?:hart|HART)|E(?:xhibit|XHIBIT)|P(?:late|LATE)|M(?:ap|AP)|ಚಿತ್ರ|ಕೋಶ್ಟಕ|ಕೋಷ್ಟಕ)\s*(?:[A-Z]?\d[\d.\-–]*|[A-Z]|[IVX]+|[೦-೯]+)\s*[.:|—–]/u;
const TABLE_NOTE = /^(?:notes?|sources?)\s*:/i;
const IMPRINT = /©|\bISBN\b|\bISSN\b|^\s*doi\b|All rights reserved|This content downloaded|All use subject to/i;
const LEADERS = /(?:\.\s?){5,}/;
const FOOTNOTE = /^\s*(?:\d{1,3}\b|[*†‡§¶])/;
const EQUATION = /[=≤≥≈∑∏∫√∂∈∀\u0000-\u0008\ue000-\uf8ff]/;
const SOURCES = /^(?:\d{1,2}\.?\s*|[IVX]+\.\s*)?(?:references|bibliography|(?:select(?:ed)?|general) bibliography|works cited|literature cited|notes|endnotes|index)\s*$/i;
const AFTER_SOURCES = /^(?:appendix|appendices|annex|supplement)/i;

const NAME = String.raw`\p{Lu}[\p{L}.'’\-]*`;
const YEAR = String.raw`(?:1[5-9]|20)\d\d[a-z]?`;
const SOURCE = String.raw`(?:(?:see(?: also)?|e\.g\.,?|cf\.|also|and)\s+)*${NAME}(?:,?\s+(?:${NAME}|and|&|et al\.?|de|van|von|der))*,?\s+${YEAR}(?:\s*,\s*(?:${YEAR}|pp?\.\s*[\d–-]+|[\d–-]+))*`;
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)';
const ASIDES = [
    /\s?(?:https?:\/\/|www\.)[^\s)\]]*[^\s)\].,;]/giu,
    /\s?\bdoi:?\s*10\.\S*[^\s.,;]/giu,
    /\s?(?:\{[^}]*\}|[\w.+-]+)@[\w-]+(?:\.[\w-]+)+/gu,
    /\s?\[\d+(?:\s*[,–-]\s*\d+)*\]/gu, // [11], [3, 7]
    new RegExp(String.raw`\s?\((?!${MONTH}\b)${SOURCE}(?:\s*;\s*${SOURCE})*\s*\)`, 'gu'), // (Smith 2001; Rao and Sak, 2017)
    new RegExp(String.raw`(?<=\p{Lu}[\p{L}'’\-]+|et al\.)\s\(${YEAR}(?:\s*,\s*(?:${YEAR}|pp?\.\s*[\d–-]+))*\)`, 'gu'), // Huang et al. (2001)
    /(?<=\p{L}{2}[.,;:!?]?["”’)]?)(?<=[.,;:!?"”’)])\d{1,3}(?=\s|$)/gu, // a footnote's number: soil.33
    /(?<=\p{L}\.\p{L}\.|\)[.,;:]|\d,)\d{1,2}(?=\s|$)/gu, // A.D.36, Peninsula).42, 250,43
    /(?<=\p{Ll}{3})\d{1,2}(?=[\s.,;:]|$)/gu, // navies34
    /(?<=[.!?]\s?["”’])\s\d{1,3}$/gu,
    /[*†‡§](?=[\s.,;:]|$)/gu,
];

const LATIN = /\p{Script=Latin}/gu;
const LETTERS = /\p{L}/gu;
const count = (text, letters) => (text.match(letters) || []).length;

/** 'en', 'kn' for Kannada and the other Indian scripts, or null for a script there is no voice for. */
export function voiceLanguage(text) {
    const indian = count(text, INDIAN);
    const latin = count(text, LATIN);
    if (Math.max(indian, latin) * 2 < count(text, LETTERS)) return null;
    return indian > latin ? 'kn' : 'en';
}

/**
 * A page's lines, from pdf.js's text items: [{ parts: [{ item, text, y, size, font, … }], y, size, x, end }].
 * Text that is turned another way than the page's is left out, such as the scale of a chart.
 */
export function toLines(items) {
    const turnOf = ([a, b]) => Math.round(Math.atan2(b, a) / (Math.PI / 2));
    const turns = new Map();
    items.forEach(({ str, transform }) => str.trim() && turns.set(turnOf(transform), (turns.get(turnOf(transform)) || 0) + str.length));
    const [usualTurn] = [...turns].sort((a, b) => b[1] - a[1])[0] || [0];

    const lines = [];
    let parts = [];
    const close = () => {
        const written = parts.filter(({ text }) => text.trim());
        if (written.length) {
            const { y, size } = written.reduce((best, part) => (part.size > best.size * 1.05 ? part : best));
            lines.push({ parts, y, size, x: Math.min(...written.map((part) => part.x)), end: Math.max(...written.map((part) => part.end)) });
        }
        parts = [];
    };
    items.forEach(({ str, transform, width = 0, fontName, hasEOL }, item) => {
        const [x, y, size] = [transform[4], transform[5], Math.hypot(transform[2], transform[3])];
        if (str && (!str.trim() || turnOf(transform) === usualTurn)) {
            // Some files don't say that a line ends
            const before = str.trim() && usualTurn === 0 ? parts.findLast(({ text }) => text.trim()) : null;
            if (before && Math.abs(before.y - y) > Math.max(before.size, size) * 1.2) close();
            parts.push({ item, text: str, x, y, size, end: x + width, font: fontName });
        }
        if (hasEOL) close();
    });
    close();
    return lines;
}

const textOf = (line) => line.parts.map(({ text }) => text).join('').replace(/\s+/g, ' ').trim();
const withoutDigits = (text) => text.toLowerCase().replace(/[\p{Nd}\s]+/gu, ' ').trim();
const numberIn = (text) => (/^\s*\d{1,4}\s*$/.test(text) ? Number(text) : null);
const numberAtEnd = (text) => /^[\divxl]{1,4}(?=\P{L})|^\d{1,4}|(?:\P{L}|^)[\divxl]{1,4}$/iu.test(text);
const middle = (sorted) => sorted[Math.floor(sorted.length / 2)];

/** The two highest and the two lowest lines; in the file they can stand anywhere. */
function edgesOf(lines) {
    const byHeight = [...lines].sort((a, b) => b.y - a.y);
    return { outer: new Set([byHeight[0], byHeight[byHeight.length - 1]]), all: new Set([...byHeight.slice(0, 2), ...byHeight.slice(-2)]) };
}

/** Whether a line reads like a page's running header: a title with a number beside it. */
function isRunningHeader(text) {
    const words = text.match(/\p{L}[\p{L}'’]*/gu) || [];
    const inCapitals = !/\p{Ll}/u.test(text); // often with an abbreviation: 4 THE ROAD TO OXIANA PT.
    return words.length <= 10 && numberAtEnd(text) && (inCapitals || !/[.!?]$/.test(text)) && words.filter((word) => /^\p{Lu}/u.test(word)).length * 2 >= words.length;
}

/** The size of the running text, and whether sizes can't be relied on, as in a scan. */
function sizesOf(lines) {
    const sizes = lines.flatMap((line) => Array(Math.ceil(textOf(line).length / 10)).fill(line.size)).sort((a, b) => a - b);
    const body = middle(sizes) || 0;
    return { body, uneven: sizes.filter((size) => Math.abs(size - body) < body * 0.03).length < sizes.length * 0.4 };
}

/** The lines of the lists of sources, notes and index at the end: Set of lines. */
function findSources(pages, body) {
    const lines = [...pages].sort(([a], [b]) => a - b).flatMap(([, page]) => page);
    const found = new Set();
    const isEntry = (line) => /\d{2}/.test(textOf(line));
    let heading = null;
    lines.forEach((line, i) => {
        const text = textOf(line);
        const after = lines.slice(i + 1, i + 25);
        const listed = after.filter(isEntry).length >= Math.max(1, after.length * 0.25) || (!/notes|index/i.test(text) && after.filter((one) => /\b(?:1[5-9]|20)\d\d\b/.test(textOf(one))).length >= 2);
        if (SOURCES.test(text) && listed) {
            heading = line;
        } else if (heading) {
            const isHeading = heading.size > body * 1.05 && line.size > heading.size * 0.97 && text.length < 90;
            if (isHeading || AFTER_SOURCES.test(text) || (after.length > 20 && after.filter(isEntry).length < (/notes|index/i.test(textOf(heading)) ? 3 : 1))) heading = null;
        }
        if (heading) found.add(line);
    });
    return found;
}

/**
 * What has to be known of the whole book. pages: Map of page number → lines.
 * headers: Set of repeated lines without their numbers. offset: the PDF's page number less the printed one.
 * body, uneven: see sizesOf. sources: see findSources.
 */
export function findRepeats(pages) {
    const lines = new Map();
    const offsets = new Map();
    const add = (counts, key) => counts.set(key, (counts.get(key) || 0) + 1);
    pages.forEach((page, n) => {
        if (page.length) new Set([...edgesOf(page).all].map((line) => withoutDigits(textOf(line)))).forEach((text) => text && add(lines, text));
        const numbers = page.flatMap(({ parts }) => parts.map(({ text }) => numberIn(text))).filter((number) => number !== null);
        new Set(numbers).forEach((number) => add(offsets, n - number));
    });
    const [offset, times] = [...offsets].reduce((best, one) => (one[1] > best[1] ? one : best), [null, 0]);
    const sizes = sizesOf([...pages.values()].flat());
    return {
        headers: new Set([...lines].filter(([, n]) => n >= REPEATS).map(([text]) => text)),
        offset: times >= REPEATS ? offset : null,
        ...sizes,
        sources: findSources(pages, sizes.body),
    };
}

/** Whether a page is a cover or title page: a few short lines, without sentences or a page number. */
const isTitlePage = (lines) => lines.length <= 15 && lines.every((line) => {
    const text = textOf(line);
    const goesOn = /^\p{Ll}/u.test(text) && !/^(?:by|of|and|the|in|with|a|an|to|for|translated|edited)\b/.test(text);
    return text.length < 60 && !goesOn && !HYPHEN.test(text) && !/\p{Ll}{2}[.!?](?:\s|$)/u.test(text) && !/^\d{1,3}$/.test(text);
});

/** The page's lines of running text and headings. */
function keepText(page, n, { headers, offset, body: usualSize, uneven, sources }) {
    if (!page.length) return [];
    const isTitle = isTitlePage(page);
    // The file can have a cover's lines in any order
    const lines = isTitle && n <= FRONT ? [...page].sort((a, b) => b.y - a.y) : page;
    const edges = edgesOf(lines);
    const printed = offset === null ? null : n - offset;
    // A part of the book may be set in another size, such as the introduction
    const letters = (some) => some.reduce((sum, line) => sum + textOf(line).length, 0);
    const inUsual = letters(lines.filter((line) => Math.abs(line.size - usualSize) < usualSize * 0.03));
    const own = sizesOf(lines).body;
    const body = uneven || (inUsual < letters(lines) * 0.2 && own > usualSize * 0.85) ? own : usualSize;
    const small = body * (uneven ? 0.78 : 0.93);
    // Contents, index
    const endInNumbers = lines.filter((line) => LEADERS.test(textOf(line)) || /[\s,]\d{1,4}$/.test(textOf(line))).length;
    if (lines.length >= 8 && endInNumbers > lines.length / 2) return [];

    const kept = lines
        .filter((line) => {
            const text = textOf(line);
            if (sources.has(line) || IMPRINT.test(text) || LEADERS.test(text)) return false;
            // The title itself is not a header, though the headers repeat it
            const isTitleLine = !numberAtEnd(text) && (isTitle || (!uneven && line.size > body * 1.1));
            if (edges.all.has(line) && (numberIn(text) !== null || (headers.has(withoutDigits(text)) && !isTitleLine))) return false;
            // In a scan, a line of capitals measures larger than it is
            const isPlain = line.size <= body * (uneven || !/\p{Ll}/u.test(text) ? 1.5 : 1.1);
            if (lines.length > 4 && edges.outer.has(line) && isPlain && (isRunningHeader(text) || /^[ivxl]+$/i.test(text))) return false;
            if (EQUATION.test(text) && (text.match(/\p{Ll}{3,}/gu) || []).length < 3) return false;
            return /\p{L}{3}/u.test(text) || !/[(),]/.test(text) || !/\s/.test(text);
        })
        .map((line) => ({
            ...line,
            parts: line.parts
                // The number may also stand at the end of some other line, in the margin
                .filter((part) => printed === null || numberIn(part.text) !== printed)
                // The mark of a footnote
                .map((part, i, all) => {
                    const isMark = part.size < line.size * 0.85 && part.y > line.y + line.size * 0.15 && /^[\d*†‡§,\s]+$/.test(part.text);
                    return isMark ? { ...part, text: /^[\p{L}(“"‘]/u.test(all[i + 1]?.text || '') ? ' ' : part.text.replace(/\S/g, '') } : part;
                }),
        }))
        .filter((line) => textOf(line));

    // Footnotes: small, with no more running text below them in their column
    const isBelow = (line, other) => other.y < line.y && !(other.end < line.x || line.end < other.x);
    const low = kept.filter((line) => line.size < small && !kept.some((other) => other.size >= small && isBelow(line, other)));
    const marked = (line) => FOOTNOTE.test(lines.find(({ parts }) => parts[0].item === line.parts[0].item)?.parts.map(({ text }) => text).join('') || textOf(line));
    const notes = new Set(low.filter((line) => line.size < body * (uneven ? 0.78 : 0.87)
        || low.some((other) => other.y >= line.y && !(other.end < line.x || line.end < other.x) && marked(other))));
    if (isTitle) return kept;
    return kept.filter((line) => !notes.has(line)).map((line) => ({ ...line, isSmall: !uneven && line.size < small }));
}

/** Without the pieces that would interrupt a listener. */
function withoutAsides(paragraph) {
    let { text, from } = paragraph;
    ASIDES.forEach((aside) => {
        [...text.matchAll(aside)].reverse().forEach(({ 0: found, index }) => {
            text = text.slice(0, index) + text.slice(index + found.length);
            from = [...from.slice(0, index), ...from.slice(index + found.length)];
        });
    });
    // The number of a section
    const [number] = (!ENDS.test(text.trimEnd()) && text.length < 100 && text.match(/^\d{1,2}(?:\.\d{1,2})*\.?\s+(?=\p{Lu})/u)) || [''];
    return { ...paragraph, text: text.slice(number.length), from: from.slice(number.length) };
}

/** Whether a paragraph is something to look at rather than to hear. */
function isForTheEye({ text, isSmall }, i, all) {
    const plain = text.trim();
    if (!/\p{L}/u.test(plain)) return !/^\d{4}$/.test(plain);
    if (CAPTION.test(plain) || (isSmall && TABLE_NOTE.test(plain))) return true;
    // The words in a chart; one small line alone is a heading
    const isChart = (other) => other && other.isSmall && !ENDS.test(other.text.trimEnd());
    if (isChart({ text, isSmall }) && ((plain.length > 100 && !/[.!?]\s\p{Lu}/u.test(plain)) || (plain.length <= 100 && /\d/.test(plain)) || isChart(all[i - 1]) || isChart(all[i + 1]) || !all[i + 1])) return true;
    const words = plain.split(' ');
    return words.length >= 5 && words.filter((word) => /^\P{L}*\d\P{L}*$/u.test(word)).length > words.length * 0.35;
}

/** The page's paragraphs: [{ text, from }], where from[i] is [item, offset] of the character text[i]. */
function toParagraphs(lines, n, repeats) {
    const kept = keepText(lines, n, repeats);
    const otherSize = repeats.uneven ? 1.5 : 1.07;
    const gaps = kept.slice(1).map((line, i) => kept[i].y - line.y).filter((gap, i) => gap > kept[i].size * 0.8 && gap < kept[i].size * 2.5).sort((a, b) => a - b);
    const usual = middle(gaps) || Infinity;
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
    const startsParagraph = (line, before, after) => {
        if (!before) return true;
        const text = textOf(line);
        const end = current.text.trimEnd();
        if (CAPTION.test(text)) return true;
        const ratio = Math.max(line.size, before.size) / (Math.min(line.size, before.size) || 1);
        // A sentence goes on after a chart, or in the next column
        if (!ENDS.test(end) && /^\p{Ll}/u.test(text) && ratio <= Math.max(otherSize, 1.2) && !CAPTION.test(end)) return false;
        if (before.y - line.y > usual * BIG_GAP || ratio > otherSize) return true;
        if (/\p{Lu}{4}/u.test(end) && !/\p{Ll}/u.test(end) && /^\P{Ll}*\p{Lu}\p{Ll}|^\p{Lu}\s\p{Ll}/u.test(text)) return true; // after a heading in capitals
        // A heading of the same size, in another type
        const [font, fontBefore] = [line, before].map(({ parts }) => parts.find((part) => part.text.trim()).font);
        if (!repeats.uneven && font !== fontBefore && end.length < 100 && !ENDS.test(end) && /^[\p{Lu}“"]/u.test(text) && before.parts.every((part) => part.font === fontBefore || !part.text.trim())) return true;
        const indent = after ? line.x - after.x : 0;
        return ENDS.test(end) && indent > line.size * 0.8 && indent < line.size * 5 && Math.abs(before.x - after.x) < line.size * 0.8;
    };
    kept.forEach((line, i) => {
        const isInitial = /^\p{Lu}$/u.test(current?.text.trim() || '') && kept[i - 1].size > line.size * 1.5; // a large first letter
        if (!isInitial && startsParagraph(line, kept[i - 1], kept[i + 1])) {
            current = { text: '', from: [], isSmall: line.isSmall };
            paragraphs.push(current);
        } else if (HYPHEN.test(current.text.trimEnd()) && /^\s*\p{Ll}/u.test(textOf(line))) {
            const at = current.text.trimEnd().length - 1;
            current.text = current.text.slice(0, at);
            current.from.length = at;
        } else if (!isInitial) {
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
    return paragraphs.map(withoutAsides).filter((paragraph, i, all) => !isForTheEye(paragraph, i, all));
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
        if (open && (ABBREVIATION.test(open) || /^\s*[IVX\d]+\.\s*$/.test(open) || /^\s*\p{Ll}/u.test(part))) {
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

const rangeOf = (page, from) => {
    const inOrder = [from[0], from[from.length - 1]].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return [page, ...inOrder[0], inOrder[1][0], inOrder[1][1] + 1];
};

/**
 * lines: Map of page number → toLines() of it, with at least the pages before and after the one asked for.
 * Returns the page's sentences: [{ text, language, ranges, last }], last at the end of a paragraph.
 */
export function sentencesOf(lines, n, repeats) {
    const paragraphs = (page) => (lines.get(page) ? toParagraphs(lines.get(page), page, repeats) : []);
    const own = paragraphs(n);
    const firstLength = (paragraph) => sentenceLengths(paragraph.text)[0];

    /** Which paragraph of the next page goes on with the end of this one, or -1. A table may stand above it. */
    const goesOn = (page, next) => {
        const end = page[page.length - 1]?.text.trimEnd();
        if (!end || !next.length || ENDS.test(end)) return -1;
        const at = voiceLanguage(next[0].text) === 'kn' ? 0 : next.slice(0, 4).findIndex(({ text }) => /^\p{Ll}/u.test(text));
        // It goes on even further
        if (at >= 0 && at === next.length - 1 && firstLength(next[at]) === next[at].text.length && !ENDS.test(next[at].text.trimEnd())) return -1;
        return at;
    };

    const begun = goesOn(paragraphs(n - 1), own);
    if (begun >= 0) {
        own[begun] = cut(own[begun], firstLength(own[begun]));
        if (!own[begun].text.trim()) own.splice(begun, 1);
    }
    const next = paragraphs(n + 1);
    const end = own.length ? goesOn(own, next) : -1;
    const carried = end >= 0 ? cut(next[end], 0, firstLength(next[end])) : null;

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
                const start = pieces[0].text.trimEnd();
                if (HYPHEN.test(start)) pieces[0] = { page: n, ...cut(pieces[0], 0, start.length - 1) };
                else pieces[0] = { page: n, text: `${start} `, from: [...pieces[0].from.slice(0, start.length), pieces[0].from[start.length - 1]] };
                pieces.push({ page: n + 1, ...carried });
            }
            let text = pieces.map((piece) => piece.text).join('');
            let from = pieces.flatMap((piece) => piece.from.map((place) => [piece.page, place]));
            while (text.trim()) {
                const upTo = text.length > LONGEST ? cutAt(text) : text.length;
                const places = from.slice(0, upTo);
                const spoken = text.slice(0, upTo).trim();
                const language = voiceLanguage(spoken);
                const misread = inEnglish && language === 'kn' && count(spoken, INDIAN) < FEWEST_INDIAN;
                if (language && !misread && /\p{L}|\p{N}{3}/u.test(spoken)) {
                    const pages = [...new Set(places.map(([page]) => page))];
                    sentences.push({
                        text: spoken,
                        language,
                        ranges: pages.map((page) => rangeOf(page, places.filter((place) => place[0] === page).map((place) => place[1]))),
                        last: s === lengths.length - 1 && upTo === text.length,
                    });
                }
                text = text.slice(upTo);
                from = from.slice(upTo);
            }
        });
    });
    return sentences;
}

const DIGITS = ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'];

/* Shortenings, in full */
const SAID = [
    [/\be\.\s?g\.,?/g, 'for example,'],
    [/\bi\.\s?e\.,?/g, 'that is,'],
    [/\bet al\./g, 'and others'],
    [/\bcf\./g, 'compare'],
    [/\bvs\./g, 'versus'],
    [/\b([Ff])ig\.\s?(?=\d)/g, '$1igure '],
    [/\b([Ff])igs\.\s?(?=\d)/g, '$1igures '],
    [/\b([Ee])q\.\s?(?=[\d(])/g, '$1quation '],
    [/\b([Ss])ec\.\s?(?=\d)/g, '$1ection '],
    [/\bpp\.\s?(?=\d)/g, 'pages '],
    [/\bp\.\s?(?=\d)/g, 'page '],
    [/(\d)\s?–\s?(?=\d)/g, '$1 to '],
    [/\s&\s/g, ' and '],
];

/** The words as the voice should be given them. */
export function forVoice(text, language) {
    if (language === 'kn') {
        // The Kannada voice skips figures, so they are read one by one
        return toKannada(text)
            .replace(/[೦-೯]/g, (digit) => String(digit.charCodeAt(0) - 0x0ce6))
            .replace(/\d+/g, (number) => ` ${[...number].map((digit) => DIGITS[digit]).join(' ')} `)
            .replace(/\s+/g, ' ')
            .trim();
    }
    const plain = SAID.reduce((all, [written, said]) => all.replace(written, said), text);
    // A heading in capitals would be spelled out letter by letter
    return /\p{Ll}/u.test(plain) || !/\p{Lu}{2}.*\s/u.test(plain)
        ? plain
        : plain.replace(/\p{L}+/gu, (word) => word[0] + word.slice(1).toLowerCase());
}
