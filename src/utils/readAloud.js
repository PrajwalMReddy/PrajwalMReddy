// Reading text aloud with the voices of the device or browser.
import { inPieces, languageOf } from './selectedText.js';

const PIECE = 200; // Chrome goes silent partway through longer ones
const VOICES_WAIT_MS = 1500;
let turn = 0; // the reading that is going on; stopping or starting another makes it out of date

const synth = () => (typeof window === 'undefined' ? null : window.speechSynthesis || null);

// Browsers fill the list of voices a moment after they are first asked
const loadVoices = (speech) => new Promise((resolve) => {
    if (speech.getVoices().length) return resolve(speech.getVoices());
    const done = () => {
        clearTimeout(timer);
        speech.removeEventListener?.('voiceschanged', done);
        resolve(speech.getVoices());
    };
    const timer = setTimeout(done, VOICES_WAIT_MS);
    speech.addEventListener?.('voiceschanged', done);
});

const speaks = (language) => (voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language;

/** Resolves once reading has begun: false when there is no voice for the text's language. onEnd runs when it is over. */
export async function readAloud(text, onEnd) {
    stopReading();
    const mine = turn;
    const speech = synth();
    if (!speech) return false;
    const language = languageOf(text);
    const voices = (await loadVoices(speech)).filter(speaks(language));
    if (mine !== turn) return true;
    if (!voices.length) return false;
    // The natural-sounding ones, then an Indian accent for Indian names, then the device's own choice
    const score = (voice) => (/natural/i.test(voice.name) ? 4 : 0) + (/[-_]in$/i.test(voice.lang) ? 2 : 0) + (voice.default ? 1 : 0);
    const voice = voices.reduce((best, one) => (score(one) > score(best) ? one : best));
    const pieces = inPieces(text, PIECE);
    pieces.forEach((piece, n) => {
        const part = new SpeechSynthesisUtterance(piece);
        part.voice = voice;
        part.lang = voice.lang;
        const over = () => mine === turn && onEnd();
        if (n === pieces.length - 1) part.onend = over;
        part.onerror = over;
        speech.speak(part);
    });
    return true;
}

export function stopReading() {
    turn += 1;
    synth()?.cancel();
}
