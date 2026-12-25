/**
 * The Library page's requests. Files travel in parts (see lib/api-handlers/library.js), and each
 * part is safe to send or fetch again, so a dropped connection only repeats that part.
 */
const API = '/api/library';
const ATTEMPTS = 4;
const PARALLEL = 3;
const KEEP_OPEN = 4;

export const MAX_FILE_BYTES = 200 * 1024 * 1024; // keep in step with MAX_BYTES on the server

// The files that can be uploaded, by extension. Keep in step with ALLOWED_MIME on the server.
const FILE_TYPES = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
    mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', wav: 'audio/wav', weba: 'audio/webm',
    mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
};
const TYPES = new Set(Object.values(FILE_TYPES));
export const ACCEPTED_FILES = [...TYPES, ...Object.keys(FILE_TYPES).map((ext) => `.${ext}`)].join(',');

const extensionOf = (name) => (name.match(/\.(\w+)$/) || [])[1]?.toLowerCase();

/** The type a chosen file is stored as, or null when it can't be uploaded. */
export const fileType = (file) => (TYPES.has(file.type) ? file.type : FILE_TYPES[extensionOf(file.name)] || null);

/** The name to save a file under, with an extension even if it was renamed without one. */
export const downloadName = ({ name, mime }) => {
    if (FILE_TYPES[extensionOf(name)]) return name;
    const ext = Object.keys(FILE_TYPES).find((key) => FILE_TYPES[key] === mime);
    return ext ? `${name}.${ext}` : name;
};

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
            const retry = !error.status || (error.status >= 500 && error.status !== 507); // 507: no room left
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

export const listItems = () => json('');

/**
 * Saves a web address. The result has existed: true when it was already in the Library.
 * An address of a PDF saves the PDF itself; if that fails, pdfProblem is 'failed', 'tooLarge' or 'noRoom'.
 * replaced is the id of an earlier link that the PDF took the place of.
 * details: { name, site } to use instead of what the page says.
 */
export const saveLink = (url, details) => json('', { method: 'POST', body: { ...details, url } });

/** changes: any of { name, read, page } */
export const updateItem = (id, changes) => json(`/${id}`, { method: 'PUT', body: changes });

/** The words read from a scanned page of a PDF (see library/scannedText.js), or null when it wasn't read yet. */
export const loadWords = async (id, page, signal) => (await json(`/${id}/words/${page}`, { signal })).lines;

export const saveWords = (id, page, lines) => json(`/${id}/words/${page}`, { method: 'PUT', body: { lines } });

/** What a word means: { word, entries } (see lib/api-handlers/dictionary.js). */
export const lookUpWord = async (word, signal) => {
    const res = await fetch(`/api/dictionary?${new URLSearchParams({ word })}`, { credentials: 'include', signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
};

/** note: { title, content } */
export const saveNote = async (note) => {
    const res = await fetch('/api/notes', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
};

export const deleteItem = async (id) => {
    await request(`/${id}`, { method: 'DELETE' });
    opened.delete(id);
};

/** Uploads one file and resolves to its entry in the list. onProgress gets 0…1. */
export async function uploadFile(file, onProgress = () => {}) {
    const mime = fileType(file);
    const { id, chunkSize, chunkCount } = await json('', { method: 'POST', body: { name: file.name, size: file.size, mime }, attempts: ATTEMPTS });
    try {
        let done = 0;
        await inParallel(chunkCount, async (n) => {
            const data = await toBase64(file.slice(n * chunkSize, (n + 1) * chunkSize));
            await request(`/${id}/chunks/${n}`, { method: 'PUT', body: { data }, attempts: ATTEMPTS });
            done += 1;
            onProgress(done / chunkCount);
        });
        const entry = await json(`/${id}/complete`, { method: 'POST', attempts: ATTEMPTS });
        keep(id, new Blob([file], { type: mime }));
        return entry;
    } catch (error) {
        request(`/${id}`, { method: 'DELETE' }).catch(() => {}); // the server also clears unfinished uploads
        throw error;
    }
}

/** The whole file as a Blob. onProgress gets 0…1. */
export async function loadFile({ id, chunkCount, mime }, { signal, onProgress = () => {} } = {}) {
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
    const blob = new Blob(parts, { type: mime });
    keep(id, blob);
    return blob;
}
