/**
 * Prepares PDFs for listening on this computer, one page after another, while the site is open. Any device can
 * ask for a book; what is made goes to the server at once, so stopping halfway loses at most a page.
 */
import { DOCUMENT_OPTIONS, pdfjsLib } from '../../components/admin/library/pdfjs';
import { scannedLines, toTextContent } from '../../components/admin/library/scannedText';
import { listItems, loadFile } from '../libraryApi';
import { endTurn, getListening, listWanted, saveAudio, takeTurn, updateListening } from '../listeningApi';
import { findRepeats, forVoice, sentencesOf, toLines } from '../spokenText';

const LOOK_MS = 60 * 1000; // for books asked for on other devices
const TURN_MS = 60 * 1000;
const RETRY_MS = 30 * 1000;
const PAGE_TRIES = 2;
const SILENT_MS = 2 * 60 * 1000; // a sentence takes seconds; the graphics chip now and then never answers
const NAME_KEY = 'library-speech-maker';

const newName = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
/** This browser's name. It is kept, so that after a reload the book is still this browser's to go on with. */
function ownName() {
    if (!navigator.locks) return newName(); // two windows could be at it, and have to be told apart
    try {
        const name = localStorage.getItem(NAME_KEY) || newName();
        localStorage.setItem(NAME_KEY, name);
        return name;
    } catch {
        return newName();
    }
}
const maker = ownName();
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/* ---------- The voice ---------- */

let worker = null;
let lastId = 0;
let job = null;
let watchdog = 0;

const closeWorker = (reason) => {
    clearTimeout(watchdog);
    worker?.terminate();
    worker = null;
    job?.reject(reason);
    job = null;
};

const expectAnswer = () => {
    clearTimeout(watchdog);
    if (job) watchdog = setTimeout(() => closeWorker(new Error('The voice stopped answering')), SILENT_MS);
};

function speak(sentences, voice, onLoading) {
    if (!worker) {
        worker = new Worker(/* webpackChunkName: "speech-voice-2" */ new URL('./speech.worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => {
            if (data.type === 'loading') job?.onLoading(data.progress);
            else if (data.type === 'sentence') job?.onLoading(null);
            else if (data.id === job?.id) {
                const { resolve, reject } = job;
                job = null;
                if (data.error) reject(new Error(data.error));
                else resolve(data);
            }
            expectAnswer();
        };
        worker.onerror = (event) => closeWorker(new Error(event.message || 'The voice stopped working'));
    }
    return new Promise((resolve, reject) => {
        job = { id: ++lastId, resolve, reject, onLoading };
        expectAnswer();
        worker.postMessage({
            id: job.id,
            voice,
            sentences: sentences.map(({ text, language, last }) => ({ text: forVoice(text, language), language, last })),
        });
    });
}

/* ---------- The text ---------- */

async function openText(item) {
    const blob = await loadFile(item);
    const task = pdfjsLib.getDocument({ data: await blob.arrayBuffer(), ...DOCUMENT_OPTIONS });
    task.onPassword = () => task.destroy();
    const pdf = await task.promise;
    const lines = new Map();
    const scanned = new Set();
    for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        // The same items as in the viewer, so that the sentence can be marked there
        const { items } = await page.getTextContent({ includeMarkedContent: true, disableNormalization: true });
        lines.set(n, toLines(items.filter(({ str }) => str !== undefined)));
        if (!lines.get(n).length) scanned.add(n);
    }
    const readScanned = async (n) => {
        if (!scanned.has(n)) return;
        const page = await pdf.getPage(n);
        const words = await scannedLines(page, item.id);
        lines.set(n, toLines(toTextContent(words, page.getViewport({ scale: 1 })).items));
        scanned.delete(n);
    };
    return {
        pageCount: pdf.numPages,
        async sentences(n) {
            // Sentences go on from page to page, so the ones beside it are needed too
            for (const page of [n, n - 1, n + 1]) await readScanned(page);
            return sentencesOf(lines, n, findRepeats(lines));
        },
        close: () => task.destroy(),
    };
}

/* ---------- One book after another ---------- */

const listeners = new Set();
let state = { id: null, phase: null, progress: 0 }; // phase: 'opening' | 'voice' | 'making' | 'failed'
let stopped = new Set(); // books stopped here, whatever the server still says
let failed = new Set(); // not tried again until asked for
let first = null; // asked for on this computer
let wake = null;
let asked = false; // since the list was last looked at
let running = false;

const change = (next) => {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener(state));
};

export const onMaking = (listener) => {
    listeners.add(listener);
    listener(state);
    return () => listeners.delete(listener);
};

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('speech-maker');
if (channel) {
    channel.onmessage = ({ data }) => {
        if (data.stop) stopHere(data.stop);
        else askHere(data.id);
    };
}

async function makeBook({ id }) {
    change({ id, phase: 'opening', progress: 0 });
    const item = (await listItems()).find((one) => one.id === id);
    if (!item) return;
    const text = await openText(item);
    const heartbeat = setInterval(() => takeTurn(id, maker).catch(() => {}), TURN_MS);
    try {
        await updateListening(id, { pageCount: text.pageCount });
        const { voice, next } = await getListening(id);
        // The server says which page is next: it follows the place, and ends when there is enough to listen to for now
        let page = next;
        while (page) {
            // Another book was asked for here in the meantime; this one goes on after it
            if (stopped.has(id) || (first && first !== id)) return;
            const sentences = await text.sentences(page);
            let sound = { seconds: 0, starts: [], mp3: null };
            let said = 0;
            for (let attempt = 1; sentences.length; attempt++) {
                try {
                    sound = await speak(sentences, voice, (progress) => {
                        if (progress === null) said += 1;
                        change(progress === null ? { phase: 'making', progress: Math.min(1, said / sentences.length) } : { phase: 'voice', progress });
                    });
                    break;
                } catch (error) {
                    if (stopped.has(id)) return;
                    console.error(`Page ${page} could not be read aloud:`, error);
                    closeWorker(error);
                    if (attempt >= PAGE_TRIES) throw Object.assign(error, { voice: true });
                }
            }
            if (stopped.has(id)) return;
            const result = await saveAudio(id, page, { voice, seconds: sound.seconds, marks: sound.starts.map((time, i) => [time, sentences[i].ranges]), mp3: sound.mp3 });
            page = result.next;
            change({ phase: 'making', progress: 0, madeAt: Date.now() });
        }
    } finally {
        clearInterval(heartbeat);
        text.close();
    }
}

async function work() {
    for (;;) {
        let wait = LOOK_MS;
        asked = false;
        try {
            const wanted = (await listWanted()).filter(({ id }) => !stopped.has(id) && !failed.has(id));
            let next = null;
            // One that another computer is at is left to it
            for (const book of [...wanted].sort((a, b) => (b.id === first) - (a.id === first))) {
                if (!next && await takeTurn(book.id, maker)) next = book;
            }
            if (next?.id !== first && !asked) first = null; // it needs nothing, or another computer is at it
            if (next) {
                wait = 0;
                try {
                    await makeBook(next);
                    change({ id: null, phase: null });
                } catch (error) {
                    console.error('Not prepared for listening:', error);
                    if (error.status === 409) wait = 0; // another voice was chosen
                    else if (error.status === 507 || error.voice || /Exception$/.test(error.name)) {
                        failed.add(next.id);
                        change({ phase: 'failed', problem: error.status === 507 ? 'noRoom' : 'failed' });
                    } else wait = RETRY_MS; // most likely no internet
                } finally {
                    if (first === next.id) first = null;
                    await endTurn(next.id, maker).catch(() => {});
                }
            }
        } catch {
            wait = RETRY_MS;
        }
        if (wait && !asked) {
            if (!state.phase) closeWorker(new Error('Not needed'));
            await Promise.race([sleep(wait), new Promise((resolve) => { wake = resolve; })]);
        }
    }
}

/** Starts looking for books to prepare; only one window of the browser does. */
export function startMaking() {
    if (running) return;
    running = true;
    if (navigator.locks) navigator.locks.request('speech-maker', work);
    else work();
}

function askHere(id) {
    stopped.delete(id);
    failed.delete(id);
    first = id;
    asked = true;
    if (state.id === id && state.phase === 'failed') change({ id: null, phase: null });
    wake?.();
}

function stopHere(id) {
    stopped.add(id);
    if (state.id !== id) return;
    closeWorker(new Error('Stopped'));
    change({ id: null, phase: null });
}

/** Call after the server was told that the book is wanted. */
export function makeNow(id) {
    askHere(id);
    channel?.postMessage({ id });
    startMaking();
}

export function stopMaking(id) {
    stopHere(id);
    channel?.postMessage({ stop: id });
}
