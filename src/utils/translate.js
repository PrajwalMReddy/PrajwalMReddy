// Google Translate, asked straight from the browser. Google turns one address away for hours at a time while
// another still answers, so there are two.
import { inPieces } from './selectedText.js';

const MOST = 4500;
const REST_MS = 30 * 60 * 1000; // how long an address that turned a request away is left alone
const KEEP = 50;

const ADDRESSES = [
    {
        url: 'https://translate.googleapis.com/translate_a/single',
        query: { client: 'gtx', dt: 't' },
        textIn: (answer) => (answer?.[0] || []).map((part) => part[0] || '').join(''),
    },
    {
        url: 'https://clients5.google.com/translate_a/t',
        query: { client: 'dict-chrome-ex' },
        textIn: (answer) => (answer || []).map((part) => (Array.isArray(part) ? part[0] : part) || '').join(' '),
    },
];
const restsUntil = new Map(); // address → time
const known = new Map(); // so that the same text isn't asked for twice

async function ask(address, text, target, signal) {
    const query = new URLSearchParams({ ...address.query, sl: 'auto', tl: target });
    const res = await fetch(`${address.url}?${query}`, { method: 'POST', body: new URLSearchParams({ q: text }), credentials: 'omit', signal });
    if (!res.ok) throw new Error(`Google Translate answered ${res.status}`);
    const translated = address.textIn(await res.json()).trim();
    if (!translated) throw new Error('Google Translate sent nothing');
    return translated;
}

async function translatePiece(text, target, signal) {
    const awake = ADDRESSES.filter(({ url }) => !(restsUntil.get(url) > Date.now()));
    let problem;
    for (const address of awake.length ? awake : ADDRESSES) {
        try {
            return await ask(address, text, target, signal);
        } catch (error) {
            if (signal?.aborted) throw error;
            restsUntil.set(address.url, Date.now() + REST_MS);
            problem = error;
        }
    }
    throw problem;
}

/** The text in the target language, 'en' or 'kn'. */
export async function translate(text, target, signal) {
    const key = `${target}:${text}`;
    if (known.has(key)) return known.get(key);
    const done = [];
    for (const piece of inPieces(text, MOST)) done.push(await translatePiece(piece, target, signal));
    const translated = done.join(' ');
    known.set(key, translated);
    if (known.size > KEEP) known.delete(known.keys().next().value);
    return translated;
}

/** The same translation on Google's own page. */
export const translatePage = (text, target) =>
    `https://translate.google.com/?${new URLSearchParams({ sl: 'auto', tl: target, text: text.slice(0, MOST), op: 'translate' })}`;
