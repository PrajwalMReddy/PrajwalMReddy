/**
 * Makes speech in the background, on this computer. English is Kokoro and Kannada is Meta's MMS.
 *   in:  { id, sentences: [{ text, language, last }], voice }
 *   out: { type: 'loading', progress } while a voice is downloaded, { type: 'sentence', id } after each sentence,
 *        { id, seconds, starts, mp3 } or { id, error }
 */
import { KokoroTTS } from 'kokoro-js';
import { AutoTokenizer, StyleTextToSpeech2Model, VitsModel, env } from '@huggingface/transformers';
import { Mp3Encoder } from '@breezystack/lamejs';

const KOKORO = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const KOKORO_REVISION = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const KANNADA = 'mms-tts-kan'; // on this site, with a mistake in the published file put right (scripts/build-voices.py)
const RATE = 24000;
const KBPS = 40; // at 32 the encoder gives silence for this rate
const FRAME = 1152;
const PAUSE = 0.12; // seconds after a sentence, on top of the voice's own
const PARAGRAPH_PAUSE = 0.45;

env.localModelPath = '/speech/models/';
env.backends.onnx.wasm.wasmPaths = '/speech/runtime/';

const loaded = new Map();
/** Keeps a voice once it is ready; one that failed is tried again next time. */
const once = (name, load) => {
    if (!loaded.has(name)) loaded.set(name, load().catch((error) => {
        loaded.delete(name);
        throw error;
    }));
    return loaded.get(name);
};

// Only the model itself is large enough to show
const onProgress = ({ status, file, progress }) => {
    if (status === 'progress' && file.endsWith('.onnx')) self.postMessage({ type: 'loading', progress: progress / 100 });
};

const loadEnglish = () => once('en', async () => {
    env.allowLocalModels = false;
    env.allowRemoteModels = true;
    // The graphics chip is several times faster, but gives noise with the smaller models
    const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
    const [model, tokenizer] = await Promise.all([
        StyleTextToSpeech2Model.from_pretrained(KOKORO, {
            revision: KOKORO_REVISION, dtype: adapter ? 'fp32' : 'q8', device: adapter ? 'webgpu' : 'wasm', progress_callback: onProgress,
        }),
        AutoTokenizer.from_pretrained(KOKORO, { revision: KOKORO_REVISION }),
    ]);
    const kokoro = new KokoroTTS(model, tokenizer);
    return async (text, voice) => (await kokoro.generate(text, { voice })).audio;
});

const loadKannada = () => once('kn', async () => {
    env.allowLocalModels = true;
    env.allowRemoteModels = false;
    const [model, tokenizer] = await Promise.all([
        VitsModel.from_pretrained(KANNADA, { dtype: 'q8', device: 'wasm', progress_callback: onProgress }),
        AutoTokenizer.from_pretrained(KANNADA),
    ]);
    const rate = model.config.sampling_rate;
    return async (text) => atRate((await model(tokenizer(text))).waveform.data, rate);
});

function atRate(sound, rate) {
    const result = new Float32Array(Math.floor((sound.length * RATE) / rate));
    for (let i = 0; i < result.length; i++) {
        const at = (i * rate) / RATE;
        const before = Math.floor(at);
        const next = sound[Math.min(before + 1, sound.length - 1)];
        result[i] = sound[before] + (next - sound[before]) * (at - before);
    }
    return result;
}

function toMp3(parts, length) {
    const samples = new Int16Array(length);
    let at = 0;
    parts.forEach((part) => part.forEach((sample) => { samples[at++] = Math.max(-1, Math.min(1, sample)) * 32767; }));
    const encoder = new Mp3Encoder(1, RATE, KBPS);
    const chunks = [];
    for (let i = 0; i < length; i += FRAME) chunks.push(new Uint8Array(encoder.encodeBuffer(samples.subarray(i, i + FRAME))));
    chunks.push(new Uint8Array(encoder.flush()));
    return new Blob(chunks).arrayBuffer();
}

async function make({ id, sentences, voice }) {
    const parts = [];
    const starts = [];
    let length = 0;
    const add = (part) => {
        parts.push(part);
        length += part.length;
    };
    for (const { text, language, last } of sentences) {
        const say = await (language === 'kn' ? loadKannada() : loadEnglish());
        const sound = await say(text, voice);
        if (sound.some((sample) => !Number.isFinite(sample))) throw new Error('The voice gave broken sound');
        starts.push(Math.round((length / RATE) * 100) / 100);
        add(sound);
        add(new Float32Array(RATE * (last ? PARAGRAPH_PAUSE : PAUSE)));
        self.postMessage({ type: 'sentence', id });
    }
    return { id, seconds: Math.round((length / RATE) * 100) / 100, starts, mp3: await toMp3(parts, length) };
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
    queue = queue.then(async () => {
        try {
            const result = await make(data);
            self.postMessage(result, [result.mp3]);
        } catch (error) {
            self.postMessage({ id: data.id, error: String(error?.message || error) });
        }
    });
};
