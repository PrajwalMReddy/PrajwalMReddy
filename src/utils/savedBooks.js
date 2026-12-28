/**
 * Books kept on this device to listen to without internet: { id, name, voice, pageCount, pages: [[page, seconds], …],
 * place } and the audio of their pages. They are removed when signing out.
 */
const NAME = 'listening-2';
const OLD_NAME = 'listening'; // its audio was silent
let database = null;

const open = () => {
    database ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(NAME, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore('books', { keyPath: 'id' });
            request.result.createObjectStore('audio');
            indexedDB.deleteDatabase(OLD_NAME);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).catch((error) => {
        database = null;
        throw error;
    });
    return database;
};

async function run(stores, mode, task) {
    const db = await open();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(stores, mode);
        const request = task((name) => transaction.objectStore(name));
        transaction.oncomplete = () => resolve(request?.result);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

const pagesOf = (id) => IDBKeyRange.bound(`${id}:`, `${id}:\uffff`);

export const listSavedBooks = () => run(['books'], 'readonly', (store) => store('books').getAll());
export const getSavedBook = (id) => run(['books'], 'readonly', (store) => store('books').get(id));
export const getSavedPage = (id, page) => run(['audio'], 'readonly', (store) => store('audio').get(`${id}:${page}`));

export const removeSavedBook = (id) => run(['books', 'audio'], 'readwrite', (store) => {
    store('books').delete(id);
    store('audio').delete(pagesOf(id));
});

export const removeAllSavedBooks = () => run(['books', 'audio'], 'readwrite', (store) => {
    store('books').clear();
    store('audio').clear();
});

/** Remembers how far a saved book was listened to. Does nothing for other books. */
export async function savePlaceHere(id, place) {
    const book = await getSavedBook(id);
    if (book) await run(['books'], 'readwrite', (store) => store('books').put({ ...book, place }));
}

/**
 * Keeps every prepared page of a book, except those that are here already. load(page) gets one.
 * Safe to stop at any time: the book lists only the pages that are here.
 */
export async function saveBook({ id, name, voice, pageCount, pages, place }, load, { signal, onProgress = () => {} } = {}) {
    let book = await getSavedBook(id);
    if (book && book.voice !== voice) {
        await removeSavedBook(id);
        book = null;
    }
    const here = new Map(book?.pages);
    // Asks the browser not to clear it when the device runs low
    navigator.storage?.persist?.().catch(() => {});
    for (const [i, [page, seconds]] of pages.entries()) {
        if (signal?.aborted) return;
        if (!here.has(page)) {
            const audio = seconds ? await load(page) : null;
            here.set(page, seconds);
            const entry = { id, name, voice, pageCount, place, pages: [...here].sort((a, b) => a[0] - b[0]) };
            await run(['books', 'audio'], 'readwrite', (store) => {
                if (audio) store('audio').put(audio, `${id}:${page}`);
                store('books').put(entry);
            });
        }
        onProgress((i + 1) / pages.length);
    }
}
