/**
 * The Files page's requests. PDFs travel in parts (see lib/api-handlers/files.js), and each part
 * is safe to send or fetch again, so a dropped connection only repeats that part.
 */
const API = '/api/files';
const ATTEMPTS = 4;
const PARALLEL = 3;
const KEEP_OPEN = 4;

export const MAX_FILE_BYTES = 50 * 1024 * 1024; // keep in step with MAX_BYTES on the server

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(path, { method = 'GET', body, signal, attempts = 1 } = {}) {
    for (let attempt = 1; ; attempt++) {
        try {
            const res = await fetch(`${API}${path}`, {
                method,
                signal,
                credentials: 'include',
                headers: body ? { 'Content-Type': 'application/json' } : undefined,
                body: body ? JSON.stringify(body) : undefined,
            });
            if (res.ok) return res;
            const data = await res.json().catch(() => ({}));
            const error = new Error(data.error || `HTTP ${res.status}`);
            error.status = res.status;
            throw error;
        } catch (error) {
            const retry = !error.status || error.status >= 500;
            if (signal?.aborted || !retry || attempt >= attempts) throw error;
            await sleep(600 * attempt);
        }
    }
}

const json = async (...args) => (await request(...args)).json();

// Runs task(0…count-1), a few at a time. The first failure stops the rest.
async function inParallel(count, task) {
    let next = 0;
    let failed = false;
    const worker = async () => {
        while (next < count && !failed) {
            const n = next++;
            try {
                await task(n);
            } catch (error) {
                failed = true;
                throw error;
            }
        }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, count) }, worker));
}

const toBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
});

// The last few files opened stay in memory, so switching back to one is instant.
const opened = new Map();
const keep = (id, blob) => {
    opened.delete(id);
    opened.set(id, blob);
    if (opened.size > KEEP_OPEN) opened.delete(opened.keys().next().value);
};

export const listFiles = () => json('');

export const renameFile = (id, name) => json(`/${id}`, { method: 'PUT', body: { name } });

export const deleteFile = async (id) => {
    await request(`/${id}`, { method: 'DELETE' });
    opened.delete(id);
};

/** Uploads one PDF and resolves to its entry in the list. onProgress gets 0…1. */
export async function uploadFile(file, onProgress = () => {}) {
    const { id, chunkSize, chunkCount } = await json('', { method: 'POST', body: { name: file.name, size: file.size } });
    try {
        let done = 0;
        await inParallel(chunkCount, async (n) => {
            const data = await toBase64(file.slice(n * chunkSize, (n + 1) * chunkSize));
            await request(`/${id}/chunks/${n}`, { method: 'PUT', body: { data }, attempts: ATTEMPTS });
            done += 1;
            onProgress(done / chunkCount);
        });
        const entry = await json(`/${id}/complete`, { method: 'POST', attempts: ATTEMPTS });
        keep(id, new Blob([file], { type: 'application/pdf' }));
        return entry;
    } catch (error) {
        request(`/${id}`, { method: 'DELETE' }).catch(() => {}); // the server also clears unfinished uploads
        throw error;
    }
}

/** The whole PDF as a Blob. onProgress gets 0…1. */
export async function loadFile({ id, chunkCount }, { signal, onProgress = () => {} } = {}) {
    if (opened.has(id)) {
        const blob = opened.get(id);
        keep(id, blob);
        return blob;
    }
    const parts = new Array(chunkCount);
    let done = 0;
    await inParallel(chunkCount, async (n) => {
        const res = await request(`/${id}/chunks/${n}`, { signal, attempts: ATTEMPTS });
        parts[n] = await res.arrayBuffer();
        done += 1;
        onProgress(done / chunkCount);
    });
    const blob = new Blob(parts, { type: 'application/pdf' });
    keep(id, blob);
    return blob;
}
