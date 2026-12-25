// Google Translate, asked from the browser. The text goes in the request's body, not in its address.
import { inPieces } from './selectedText.js';

const ADDRESS = 'https://translate.googleapis.com/translate_a/single';
const MOST_AT_ONCE = 4500;

const RETRY_MS = 1500;
const KEEP = 50;
const known = new Map(); // so that the same text isn't asked for twice

const pause = (ms, signal) => new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

async function ask(text, target, signal) {
    const query = new URLSearchParams({ client: 'gtx', sl: 'auto', tl: target, dt: 't' });
    const res = await fetch(`${ADDRESS}?${query}`, { method: 'POST', body: new URLSearchParams({ q: text }), credentials: 'omit', signal });
    if (!res.ok) throw new Error(`Google Translate answered ${res.status}`);
    const translated = ((await res.json())[0] || []).map((part) => part[0] || '').join('').trim();
    if (!translated) throw new Error('Google Translate sent nothing');
    return translated;
}

/**
 * The text in the target language, 'en' or 'kn'. Google turns requests away when many come in a short
 * time; one more try is made after a pause, and then it is up to the reader (see translatePage).
 */
export async function translate(text, target, signal) {
    const key = `${target}:${text}`;
    if (known.has(key)) return known.get(key);
    const done = [];
    for (const piece of inPieces(text, MOST_AT_ONCE)) {
        done.push(await ask(piece, target, signal).catch(async (error) => {
            if (signal?.aborted) throw error;
            await pause(RETRY_MS, signal);
            return ask(piece, target, signal);
        }));
    }
    const translated = done.join(' ');
    known.set(key, translated);
    if (known.size > KEEP) known.delete(known.keys().next().value);
    return translated;
}

/** The same translation on Google's own page. */
export const translatePage = (text, target) =>
    `https://translate.google.com/?${new URLSearchParams({ sl: 'auto', tl: target, text: text.slice(0, MOST_AT_ONCE), op: 'translate' })}`;
