/** Requests for listening to the Library's PDFs (see lib/api-handlers/listening.js). */
const ATTEMPTS = 4;

// Kokoro's voices. Keep in step with VOICES on the server. Kannada has one voice, which is always used for it.
export const VOICES = ['am_michael', 'af_heart', 'bf_emma', 'bm_george'];
export const DEFAULT_VOICE = VOICES[0];
const FORMAT = 2; // keep in step with FORMAT on the server

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function request(path, { method = 'GET', body, attempts = 1, keepalive } = {}) {
    for (let attempt = 1; ; attempt++) {
        try {
            const res = await fetch(`/api${path}`, {
                method,
                keepalive,
                credentials: 'include',
                headers: body ? { 'Content-Type': 'application/json' } : undefined,
                body: body ? JSON.stringify(body) : undefined,
            });
            if (res.ok) return await res.json();
            throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
        } catch (error) {
            const retry = !error.status || (error.status >= 500 && error.status !== 507); // 507: no room left
            if (!retry || attempt >= attempts) throw error;
            await sleep(800 * attempt);
        }
    }
}

/** { voice, wanted, needed, next, pageCount, making, bytes, place, pages: [[page, seconds], …] } */
export const getListening = (id) => request(`/library/${id}/listening`);

/** changes: any of { wanted, voice, pageCount, place }. Another voice removes the audio made so far. */
export const updateListening = (id, changes, options) => request(`/library/${id}/listening`, { method: 'PUT', body: changes, ...options });

export const removeListening = (id) => request(`/library/${id}/listening`, { method: 'DELETE' });

/** The PDFs that need pages just now: [{ id, name }] */
export const listWanted = () => request('/listening');

/** Whether this computer may prepare the PDF now; another one may be doing it. */
export const takeTurn = (id, maker) => request(`/library/${id}/listening`, { method: 'POST', body: { maker } })
    .then(() => true, (error) => {
        if (error.status === 409) return false;
        throw error;
    });

export const endTurn = (id, maker) => request(`/library/${id}/listening`, { method: 'POST', body: { maker, done: true } });

const toBase64 = (buffer) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([buffer]));
});

/** → { next }: the page to make after it, or null when there is enough for now */
export const saveAudio = async (id, page, { voice, seconds, marks, mp3 }) => request(`/library/${id}/audio/${page}`, {
    method: 'PUT', body: { format: FORMAT, voice, seconds, marks, data: mp3 ? await toBase64(mp3) : '' }, attempts: ATTEMPTS,
});

/** One page: { seconds, marks, blob } */
export async function loadAudio(id, page) {
    const { seconds, marks, data } = await request(`/library/${id}/audio/${page}`, { attempts: ATTEMPTS });
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
    return { seconds, marks, blob: new Blob([bytes], { type: 'audio/mpeg' }) };
}

/** Phones and tablets have too little memory for the voices, so they leave the work to a computer. */
export const isComputer = () => {
    const { userAgent, userAgentData, maxTouchPoints } = navigator;
    return !userAgentData?.mobile && !/Android|iPhone|iPad|iPod/i.test(userAgent) && !(/Macintosh/.test(userAgent) && maxTouchPoints > 1);
};
