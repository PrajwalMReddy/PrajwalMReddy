// Makes scanned PDF pages selectable. A page with no text of its own is read with Tesseract, here in
// the browser, and its words are given to pdf.js as if they had come from the file. The words are kept
// on the server, so each page is read once.
import { loadWords, saveWords } from '../../../utils/libraryApi';
import { besideLines, evenLines } from '../../../utils/scannedLines';

const LANGUAGES = ['kan', 'eng'];
const LSTM_ONLY = 1; // the engine these language files are for
const LONG_SIDE = 2300; // pixels: about 200 dots an inch for a book page
const LEAST_CONFIDENCE = 30; // below this it is usually a stain or part of a picture
const IDLE_MS = 60 * 1000;
const FONT = 'scanned';
const BASELINE = 0.8; // how far down a line of text its baseline is

const round = (n) => Math.round(n * 10000) / 10000;

/** Tesseract's result as [[top, height, [[word, left, width], …]], …], in parts of the page's size. */
export function toLines(blocks, width, height) {
    return (blocks || [])
        .flatMap((block) => block.paragraphs)
        .flatMap((paragraph) => paragraph.lines)
        .map(({ bbox, words }) => [
            round(bbox.y0 / height),
            round((bbox.y1 - bbox.y0) / height),
            words
                .filter((word) => word.text.trim() && word.confidence >= LEAST_CONFIDENCE)
                .map((word) => [word.text.trim(), round(word.bbox.x0 / width), round((word.bbox.x1 - word.bbox.x0) / width)]),
        ])
        .filter(([, , words]) => words.length);
}

/** Lets a drag in the space beside a line select to that line's end. layer: pdf.js's text layer of the page. */
export function reachBeside(layer, lines) {
    const spans = [...layer.querySelectorAll(':scope > span')];
    if (spans.length !== lines.reduce((sum, [, , words]) => sum + words.length, 0)) return;
    layer.classList.add('is-scanned');
    let at = 0;
    besideLines(lines).forEach(([before, after], n) => {
        const words = lines[n][2];
        const first = spans[at];
        const last = spans[at + words.length - 1];
        at += words.length;
        const firstWidth = words.length > 1 ? Math.max(words[0][2], words[1][1] - words[0][1]) : words[0][2];
        // As a share of the word's own width, which holds at every zoom
        first.style.setProperty('--before', `${Math.round((before / (firstWidth || 1)) * -100)}%`);
        last.style.setProperty('--after', `${Math.round((after / (words[words.length - 1][2] || 1)) * -100)}%`);
    });
}

/** The lines as pdf.js describes a page's text. */
export function toTextContent(lines, viewport) {
    const items = evenLines(lines).flatMap(([top, height, words]) => words.map(([text, left, width], i) => {
        const last = i === words.length - 1;
        // Each word reaches to the next, so that a selection has no gaps
        const reach = last ? width : Math.max(width, words[i + 1][1] - left);
        const x = left * viewport.width;
        const y = (top + height * BASELINE) * viewport.height;
        const size = height * viewport.height;
        // The page may be turned, so ask where "right" and "up" are on it
        const [x0, y0] = viewport.convertToPdfPoint(x, y);
        const [x1, y1] = viewport.convertToPdfPoint(x + 1, y);
        const [x2, y2] = viewport.convertToPdfPoint(x, y - 1);
        return {
            str: last ? text : `${text} `,
            dir: 'ltr',
            transform: [size * (x1 - x0), size * (y1 - y0), size * (x2 - x0), size * (y2 - y0), x0, y0],
            width: reach * viewport.width * Math.hypot(x1 - x0, y1 - y0),
            height: size * Math.hypot(x2 - x0, y2 - y0),
            fontName: FONT,
            hasEOL: last,
        };
    }));
    return { items, styles: { [FONT]: { ascent: BASELINE, descent: BASELINE - 1, vertical: false, fontFamily: 'sans-serif' } }, lang: null };
}

// One Tesseract for the whole site: it takes a few megabytes, and is closed when it has been idle
let reader = null;
let idle = 0;
const getReader = () => {
    clearTimeout(idle);
    reader ??= import(/* webpackChunkName: "tesseract" */ 'tesseract.js')
        .then(({ createWorker }) => createWorker(LANGUAGES, LSTM_ONLY, {
            workerPath: '/tesseract/worker.min.js',
            corePath: '/tesseract',
            langPath: '/tesseract',
            workerBlobURL: false,
        }))
        .catch((error) => {
            reader = null;
            throw error;
        });
    return reader;
};
const closeWhenIdle = () => {
    clearTimeout(idle);
    idle = setTimeout(() => {
        reader?.then((worker) => worker.terminate()).catch(() => {});
        reader = null;
    }, IDLE_MS);
};

async function recognize(page, intent = 'display') {
    const { width, height } = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: LONG_SIDE / Math.max(width, height) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    try {
        await page.render({ canvas, viewport, intent, background: '#fff' }).promise;
        const worker = await getReader();
        const { data } = await worker.recognize(canvas, {}, { text: false, blocks: true });
        return toLines(data.blocks, canvas.width, canvas.height);
    } finally {
        canvas.width = 0; // frees its memory at once
        closeWhenIdle();
    }
}

// Pages are read one at a time, the last one asked for first: that is the one being looked at
const waiting = [];
let working = false;
async function work() {
    if (working) return;
    working = true;
    while (waiting.length) {
        const job = waiting.pop();
        await job().catch(() => {});
    }
    working = false;
}
const inTurn = (task) => new Promise((resolve, reject) => {
    waiting.push(() => task().then(resolve, reject));
    work();
});

/** A scanned page's words, for reading them aloud. Unlike the pages on screen it goes on in a window that is hidden. */
export async function scannedLines(page, id) {
    const saved = await loadWords(id, page.pageNumber);
    if (saved) return saved;
    const lines = await inTurn(() => recognize(page, 'print'));
    saveWords(id, page.pageNumber, lines).catch(() => {}); // read again next time
    return lines;
}

async function readAll(stream) {
    const chunks = [];
    const from = stream.getReader();
    for (;;) {
        const { value, done } = await from.read();
        if (done) return chunks;
        chunks.push(value);
    }
}

/**
 * Call before the document is shown. onReading(pages) gets the Set of pages being read just now.
 * Returns what to call with each text layer pdf.js has drawn, and its page number.
 */
export function makeSelectable(pdf, { id, signal, onReading }) {
    const known = new Map(); // page number → promise of its lines
    const reading = new Set();
    const setReading = (n, on) => {
        reading[on ? 'add' : 'delete'](n);
        if (!signal.aborted) onReading(new Set(reading));
    };

    const linesOf = async (page, isWanted) => {
        const n = page.pageNumber;
        const saved = await loadWords(id, n, signal).catch(() => null);
        if (saved) return saved;
        setReading(n, true);
        try {
            return await inTurn(async () => {
                if (signal.aborted || !isWanted()) throw new Error('No longer needed');
                const lines = await recognize(page);
                saveWords(id, n, lines).catch(() => {}); // read again next time
                return lines;
            });
        } finally {
            setReading(n, false);
        }
    };

    const patched = new WeakSet();
    const getPage = pdf.getPage.bind(pdf);
    pdf.getPage = async (n) => {
        const page = await getPage(n);
        if (patched.has(page)) return page;
        patched.add(page);
        const ownText = page.streamTextContent.bind(page);
        let views = 0; // how many text layers are waiting for this page
        page.streamTextContent = (params) => {
            let cancelled = false;
            views += 1;
            return new ReadableStream({
                async start(controller) {
                    try {
                        const chunks = await readAll(ownText(params));
                        if (!chunks.some(({ items }) => items.some((item) => item.str?.trim()))) {
                            if (!known.has(n)) {
                                known.set(n, linesOf(page, () => views > 0));
                                known.get(n).catch(() => known.delete(n));
                            }
                            try {
                                chunks.push(toTextContent(await known.get(n), page.getViewport({ scale: 1 })));
                            } catch (error) {
                                if (!signal.aborted && !cancelled) console.warn(`Page ${n} could not be read:`, error);
                            }
                        }
                        if (cancelled) return;
                        chunks.forEach((chunk) => controller.enqueue(chunk));
                        controller.close();
                    } catch (error) {
                        if (!cancelled) controller.error(error);
                    } finally {
                        if (!cancelled) views -= 1;
                    }
                },
                cancel() {
                    cancelled = true;
                    views -= 1;
                },
            });
        };
        return page;
    };

    return (layer, n) => known.get(n)?.then((lines) => reachBeside(layer, lines), () => {});
}
