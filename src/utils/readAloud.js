// Reading text aloud with the voices of the device or browser.
import { inPieces, languageOf } from './selectedText.js';

const PIECE = 200; // Chrome goes silent partway through longer ones
const VOICES_WAIT_MS = 1500;
let stopCurrent = null; // only one text is read at a time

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

const voiceFor = async (speech, language) => {
    const voices = (await loadVoices(speech)).filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language);
    // The natural-sounding ones, then an Indian accent for Indian names, then the device's own choice
    const score = (voice) => (/natural/i.test(voice.name) ? 4 : 0) + (/[-_]in$/i.test(voice.lang) ? 2 : 0) + (voice.default ? 1 : 0);
    return voices.sort((a, b) => score(b) - score(a))[0];
};

/**
 * Begins reading, in place of whatever is being read. onEnd runs once, when it is over for any reason;
 * onNoVoice before it when the device cannot read the text's language. Returns a function that stops it.
 */
export function readAloud(text, { onEnd, onNoVoice }) {
    stopCurrent?.();
    const speech = window.speechSynthesis;
    let over = false;
    const end = () => {
        if (over) return;
        over = true;
        if (stopCurrent === stop) stopCurrent = null;
        onEnd();
    };
    const stop = () => {
        if (over) return;
        end();
        speech?.cancel();
    };
    stopCurrent = stop;

    (async () => {
        const voice = speech && await voiceFor(speech, languageOf(text));
        if (over) return;
        if (!voice) {
            onNoVoice();
            end();
            return;
        }
        const parts = inPieces(text, PIECE).map((piece) => Object.assign(new SpeechSynthesisUtterance(piece), { voice, lang: voice.lang, onerror: end }));
        if (!parts.length) return end();
        parts[parts.length - 1].onend = end;
        parts.forEach((part) => speech.speak(part));
    })();
    return stop;
}
