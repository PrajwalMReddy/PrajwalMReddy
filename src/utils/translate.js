// Google Translate, asked straight from the browser. Either address takes a list of texts and answers with a
// list; Google turns one away for a while when it is busy, and the other still answers.
import { inPieces } from './selectedText.js';

const ADDRESSES = [
    'https://translate.googleapis.com/translate_a/t?client=gtx',
    'https://clients5.google.com/translate_a/t?client=dict-chrome-ex',
];
const MOST = 4500; // characters in one request
const REST_MS = 30 * 60 * 1000; // how long an address that turned a request away is left alone
const KEEP = 100;

const restsUntil = new Map(); // address → time
const known = new Map(); // so that the same text isn't asked for twice

async function askOne(address, texts, target, signal) {
    const body = new URLSearchParams(texts.map((text) => ['q', text]));
    const res = await fetch(`${address}&sl=auto&tl=${target}`, { method: 'POST', body, credentials: 'omit', signal });
    if (!res.ok) throw new Error(`Google Translate answered ${res.status}`);
    // [["translated", "its language"], …]
    const answers = (await res.json()).map((one) => String((Array.isArray(one) ? one[0] : one) || '').trim());
    if (answers.length !== texts.length || answers.includes('')) throw new Error('Google Translate left something out');
    return answers;
}

async function ask(texts, target, signal) {
    const awake = ADDRESSES.filter((address) => !(restsUntil.get(address) > Date.now()));
    let problem;
    for (const address of awake.length ? awake : ADDRESSES) {
        try {
            return await askOne(address, texts, target, signal);
        } catch (error) {
            if (signal?.aborted) throw error;
            restsUntil.set(address, Date.now() + REST_MS);
            problem = error;
        }
    }
    throw problem;
}

/** Each of the texts in the target language, 'en' or 'kn', in the same order. */
export async function translateAll(texts, target, signal) {
    const key = JSON.stringify([target, texts]);
    if (known.has(key)) return known.get(key);

    const pieces = texts.flatMap((text, from) => inPieces(text, MOST).map((piece) => ({ piece, from })));
    const requests = [];
    let room = 0;
    for (const one of pieces) {
        if (one.piece.length > room) {
            requests.push([]);
            room = MOST;
        }
        requests[requests.length - 1].push(one);
        room -= one.piece.length;
    }
    const translated = texts.map(() => []);
    for (const request of requests) {
        const answers = await ask(request.map(({ piece }) => piece), target, signal);
        request.forEach(({ from }, n) => translated[from].push(answers[n]));
    }

    const result = translated.map((parts) => parts.join(' '));
    known.set(key, result);
    if (known.size > KEEP) known.delete(known.keys().next().value);
    return result;
}

export const translate = async (text, target, signal) => (await translateAll([text], target, signal))[0];

/** The same translation on Google's own page. */
export const translatePage = (text, target) =>
    `https://translate.google.com/?${new URLSearchParams({ sl: 'auto', tl: target, text: text.slice(0, MOST), op: 'translate' })}`;
