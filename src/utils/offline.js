/**
 * Working without internet, in the desktop app only: a browser may be on someone else's computer.
 *
 * It sits under the admin pages' own requests, so they need to know nothing about it. What the server
 * sends is also kept on this computer and shown when the server can't be reached. Changes made then
 * wait here, are shown as if they were saved, and are uploaded in order once it can be.
 *
 * Nothing is lost or saved twice: a change leaves this computer only once the server has answered it,
 * and new items get their final id here (lib/sentId.js). If an item was also changed elsewhere, only
 * the fields changed here are sent, and a note whose writing was changed in both places is kept twice.
 */
import {
    LISTS, applyOps, changeItem, clashes, createItem, isOtherVersion, itemsOf, ownChanges, savedLink, withItems,
} from './offlineData.js';

const SESSION = '/api/auth/session';
// Kept as they were last seen
const READS = /^\/api\/(dashboard\/(settings|news|weather|calendar)|budget\/stats|screen-time)$/;
const PRELOAD = [
    '/api/todos', '/api/notes', '/api/reminders', '/api/notifications/read', '/api/library', '/api/budget/expenses',
    '/api/budget/income', '/api/budget/planner', '/api/budget/stats', '/api/networking/people',
    '/api/networking/interactions?limit=100', '/api/dashboard/settings',
];
const RECENT = 100; // interactions the server sends at most
const FRESH_MS = 30 * 60 * 1000;
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const CHECK_MS = 30 * 1000;
const PAUSE_MS = 10 * 1000; // after a failure, before the server is tried again
const SLOW_MS = 12 * 1000;
const UPLOAD_WAIT_MS = 4 * 1000;
const MOST_TRIES = 10; // when the server fails on one change, so that it doesn't hold up the rest

const answer = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** { path, list, id, query } of an address of the site's API, or null. */
function parse(input) {
    if (typeof input !== 'string' || !input.startsWith('/api/')) return null;
    const url = new URL(input, 'https://x');
    ['_t', 'fresh'].forEach((name) => url.searchParams.delete(name));
    const path = url.pathname;
    const [, parent, id] = path.match(/^(.*)\/([a-f0-9]{24})$/) || [];
    const list = LISTS[path] ? path : LISTS[parent] ? parent : null;
    return { path, list, id: list && id, query: url.searchParams, key: path + url.search };
}

/**
 * store: { get, set, remove, entries(prefix) }, all async. lock(name, task) runs one task of a name at
 * a time across windows. copyTitle(title) names the second copy of a note.
 */
export function createOffline({ request, store, lock, copyTitle, onChange = () => {}, now = () => Date.now() }) {
    let offline = false;
    let failedAt = 0;
    let writes = 0; // so that a list asked for before a change doesn't replace the one after it
    let uploading = null;
    let lastKey = 0;
    const movedTo = new Map(); // notes kept twice: an open page goes on editing its own copy

    const setOffline = (value) => {
        failedAt = value ? now() : 0;
        if (offline === value) return;
        offline = value;
        onChange();
    };

    /** The site's answer. Throws when it can't be reached. */
    async function reach(input, options) {
        if (offline && now() - failedAt < PAUSE_MS) throw new TypeError('No internet');
        try {
            const res = await request(input, options);
            setOffline(false);
            return res;
        } catch (error) {
            if (error?.name !== 'AbortError') setOffline(true);
            throw error;
        }
    }

    const cached = async (key) => (await store.get(`cache:${key}`))?.data;
    const keep = (key, data) => store.set(`cache:${key}`, { data, at: now() });
    const allOps = async () => (await store.entries('op:')).map(([key, op]) => ({ ...op, key }));
    const waiting = async () => (await allOps()).filter((op) => !op.refused);

    /** Changes a kept list. Does nothing if it was never loaded. */
    const updateKept = (list, change) => lock('offline-data', async () => {
        const payload = await cached(list);
        if (payload) await keep(list, withItems(list, payload, change(itemsOf(list, payload))));
    });

    /** Keeps a list the server sent, and returns all that is known of it. */
    async function keepList({ list, query }, payload) {
        if (list !== '/api/networking/interactions') return keep(list, payload);
        // Asked for by person, or only the latest: together with the ones kept before
        const person = query.get('personId');
        const oldest = payload.length < RECENT ? '' : payload[payload.length - 1].date;
        const ids = new Set(payload.map(({ id }) => id));
        const others = ((await cached(list)) || []).filter((item) =>
            !ids.has(item.id) && (person ? item.personId !== person : item.date < oldest));
        return keep(list, [...others, ...payload].sort((a, b) => b.date.localeCompare(a.date)));
    }

    const shown = ({ list, query }, payload, ops) => {
        const items = applyOps(list, itemsOf(list, payload), ops);
        const person = list === '/api/networking/interactions' && query.get('personId');
        return withItems(list, payload, person ? items.filter((item) => item.personId === person) : items);
    };

    async function readList(target, input, options) {
        if (target.list === '/api/notes') movedTo.clear();
        const before = await waiting();
        if (before.length) await Promise.race([upload(), sleep(UPLOAD_WAIT_MS)]);
        const kept = await cached(target.list);
        const seen = writes;
        try {
            const res = await withLimit(input, options, kept, true);
            if (!res.ok) return res;
            const payload = await res.clone().json();
            if (seen === writes) await keepList(target, payload);
            // What was waiting when this was asked for may have been uploaded since: it is applied again
            const ops = new Map([...before, ...await waiting()].map((op) => [op.key, op]));
            return ops.size ? answer(shown(target, payload, [...ops.values()])) : res;
        } catch (error) {
            if (kept === undefined || options.signal?.aborted) throw error;
            return answer(shown(target, kept, await waiting()));
        }
    }

    /** Gives up on a slow answer when there is something kept to show instead. */
    async function withLimit(input, options, kept, isList) {
        if (kept === undefined || options.signal) return reach(input, options);
        const limit = new AbortController();
        const timer = setTimeout(() => limit.abort(), SLOW_MS);
        try {
            return await reach(input, { ...options, signal: limit.signal });
        } catch (error) {
            if (limit.signal.aborted && isList) setOffline(true);
            throw error;
        } finally {
            clearTimeout(timer);
        }
    }

    async function readOther({ key }, input, options) {
        const kept = await cached(key);
        try {
            const res = await withLimit(input, options, kept);
            if (res.ok) await keep(key, await res.clone().json());
            return res;
        } catch (error) {
            if (kept === undefined || options.signal?.aborted) throw error;
            return answer(kept);
        }
    }

    async function readSession(options) {
        const kept = await cached(SESSION);
        try {
            const res = await withLimit(SESSION, options, kept);
            if (res.ok) await keep(SESSION, await res.clone().json());
            return res;
        } catch (error) {
            if (!kept) throw error;
            return answer(kept);
        }
    }

    /** Puts a change in the queue and answers as the server would. */
    async function hold(op) {
        const { list, method, id } = op;
        const decide = async () => {
            const ops = await waiting();
            const payload = await cached(list);
            if (LISTS[list].apply) return { save: op, reply: op.body };
            const items = applyOps(list, itemsOf(list, payload), ops);
            const item = items.find((one) => one.id === id);
            if (method === 'POST') {
                if (list === '/api/library') {
                    const { url, item: existing } = savedLink(items, op.body.url);
                    if (!url) return { reply: { error: 'This is not a web address' }, status: 400 };
                    if (existing) return { reply: { ...existing, existed: true } };
                    op.body = { ...op.body, url };
                }
                return { save: op, reply: createItem(list, op, items), status: 201 };
            }
            if (method === 'DELETE') return { save: { ...op, name: nameOf(item) }, reply: { id, success: true, deleted: true } };
            const next = changeItem(list, item || { id }, op);
            const earlier = ops.filter((one) => one.id === id);
            const last = earlier[earlier.length - 1];
            // One change of an item is enough, however often it is saved
            const save = last?.method === 'PUT'
                ? { ...last, body: { ...last.body, ...op.body }, at: op.at, name: nameOf(next) }
                // The version it was made to, unless that is one that was only here
                : { ...op, base: earlier.length ? null : item || null, copyId: newId(), name: nameOf(next) };
            return { save, reply: next };
        };
        const { reply, status } = await lock('offline-data', async () => {
            const result = await decide();
            if (!result.save) return result;
            lastKey = Math.max(now(), lastKey + 1);
            const { key = `op:${String(lastKey).padStart(15, '0')}`, ...rest } = result.save;
            await store.set(key, rest);
            return result;
        });
        onChange();
        if (list !== '/api/networking/people' || method !== 'PUT') return answer(reply, status);
        const history = applyOps('/api/networking/interactions', (await cached('/api/networking/interactions')) || [], await waiting());
        return answer({ person: reply, interactions: history.filter((one) => one.personId === id) });
    }

    const nameOf = (item) => item?.title || item?.name || item?.item || item?.summary || '';

    /** What the server answered to a change also goes into what is kept. */
    async function noteAnswer({ list, method, id, body }, data) {
        writes += 1;
        if (LISTS[list].noList) return;
        if (LISTS[list].apply) {
            await updateKept(list, (items) => LISTS[list].apply(items, { body }));
        } else if (method === 'DELETE') {
            await updateKept(list, (items) => items.filter((item) => item.id !== id));
        } else {
            const { existed, replaced, pdfProblem, ...item } = LISTS[list].itemOf?.(data) || data;
            if (item.id) await updateKept(list, (items) => (items.some((one) => one.id === item.id)
                ? items.map((one) => (one.id === item.id ? item : one))
                : [item, ...items.filter((one) => one.id !== replaced)]));
        }
        refreshSoon(LISTS[list].refresh);
    }

    const toRefresh = new Set();
    let refreshTimer = null;
    /** Lists the server changes along with another one are loaded again a little later. */
    function refreshSoon(paths = []) {
        paths.forEach((path) => toRefresh.add(path));
        if (!toRefresh.size || refreshTimer) return;
        refreshTimer = setTimeout(async () => {
            refreshTimer = null;
            const list = [...toRefresh];
            toRefresh.clear();
            for (const path of list) await load(path).catch(() => {});
        }, 5000);
        refreshTimer.unref?.();
    }

    /** Loads something to keep it, without the changes that wait. */
    async function load(input) {
        const target = parse(input);
        const seen = writes;
        const res = await reach(input, { credentials: 'include' });
        if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
        const payload = await res.json();
        if (seen === writes) await (target.list ? keepList(target, payload) : keep(target.key, payload));
        return payload;
    }

    async function write({ list, id: asked, key: address }, options) {
        const id = movedTo.get(asked) || asked;
        const key = id === asked ? address : `${list}/${id}`;
        const method = options.method.toUpperCase();
        let body = {};
        try {
            body = options.body === undefined ? {} : JSON.parse(options.body);
        } catch {
            return reach(key, options);
        }
        // A file for the Library is sent in parts, which needs the server
        const canWait = !(list === '/api/library' && method === 'POST' && body.url === undefined);
        const op = { list, method, id: id || newId(), body, at: new Date(now()).toISOString() };
        if (canWait && (await waiting()).length) {
            const res = await hold(op); // after the ones before it
            upload();
            return res;
        }
        try {
            const headers = method === 'POST' ? { ...options.headers, 'X-Item-Id': op.id } : options.headers;
            const res = await reach(key, { ...options, headers });
            if (res.ok && canWait) await noteAnswer(op, await res.clone().json().catch(() => ({})));
            else if (res.ok) refreshSoon([list]); // the file is not in the Library until its parts are
            return res;
        } catch (error) {
            if (!canWait || options.signal?.aborted) throw error;
            return hold(op);
        }
    }

    const send = ({ list, method, id, body }) => reach(method === 'POST' || LISTS[list].apply ? list : `${list}/${id}`, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(method === 'POST' ? { 'X-Item-Id': id } : {}) },
        body: method === 'DELETE' ? undefined : JSON.stringify(body),
    });

    /** What to send for a change that waited: null if nothing is left of it. */
    async function settle(op, fresh) {
        if (op.method !== 'PUT' || !op.base) return op;
        if (!fresh.has(op.list)) fresh.set(op.list, itemsOf(op.list, await load(op.list)));
        const theirs = fresh.get(op.list).find((item) => item.id === op.id);
        const copy = (title) => ({ ...op, method: 'POST', id: op.copyId, body: { ...op.base, ...op.body, title }, isCopy: true });
        if (!theirs) return LISTS[op.list].writing ? copy(op.body.title ?? op.base.title) : op;
        if (!isOtherVersion(op.list, theirs, op.base)) return op;
        if (clashes(op.list, op.base, theirs, op.body)) return copy(copyTitle(op.body.title ?? op.base.title));
        const body = ownChanges(op.list, op.base, op.body);
        return Object.keys(body).length ? { ...op, body } : null;
    }

    async function uploadAll() {
        const done = { uploaded: 0, copies: [], refused: 0 };
        const fresh = new Map();
        const lists = new Set();
        for (let [op] = await waiting(); op; [op] = await waiting()) {
            let res = null;
            let sent;
            try {
                sent = await settle(op, fresh);
                res = sent && await send(sent);
            } catch {
                break; // no connection, or signed out: all of it stays
            }
            if (res?.status >= 500 && (op.tries || 0) + 1 < MOST_TRIES) {
                await lock('offline-data', async () => {
                    const { key } = op;
                    const latest = await store.get(key);
                    if (latest) await store.set(key, { ...latest, tries: (latest.tries || 0) + 1 });
                });
                break;
            }
            const isGone = res?.status === 404 && op.method === 'DELETE';
            if (res && !res.ok && !isGone && [401, 403, 408, 429].includes(res.status)) break;
            const refused = res && !res.ok && !isGone;
            const data = refused || !res ? {} : await res.json().catch(() => ({}));
            await lock('offline-data', async () => {
                const latest = await store.get(op.key);
                if (!latest) return;
                const { key, ...rest } = op;
                if (refused) await store.set(key, { ...latest, refused: true });
                // Changed again while it was being sent: that is a change to what the server has now
                else if (latest.at !== rest.at) await store.set(key, { ...latest, base: null, ...(sent?.isCopy ? { id: sent.id } : {}) });
                else await store.remove(key);
            });
            if (refused) done.refused += 1;
            else {
                done.uploaded += 1;
                if (sent?.isCopy) {
                    done.copies.push({ from: op.id, id: sent.id, title: sent.body.title });
                    movedTo.set(op.id, sent.id);
                }
                if (sent) await noteAnswer(sent, data);
                lists.add(op.list);
            }
            onChange();
        }
        for (const list of lists) if (!LISTS[list].noList) await load(list).catch(() => {});
        if (done.uploaded || done.refused) onChange(done);
    }

    /** Uploads what waits, one window at a time. */
    function upload() {
        uploading = uploading || lock('offline-upload', uploadAll)
            .catch((error) => console.error('Upload of kept changes failed:', error))
            .finally(() => { uploading = null; });
        return uploading;
    }

    /** What all admin requests go through. */
    async function handle(input, options = {}) {
        const target = parse(input);
        if (!target) return request(input, options);
        const method = (options.method || 'GET').toUpperCase();
        if (method === 'GET') {
            if (target.path === SESSION) return readSession(options);
            if (target.list && LISTS[target.list].noList) {
                const op = (await waiting()).find((one) => one.id === target.id && one.method === 'POST');
                return op ? answer({ id: op.id, ...op.body }) : reach(input, options);
            }
            if (target.list && !target.id) return readList(target, input, options);
            if (READS.test(target.path)) return readOther(target, input, options);
        } else if (target.list && Boolean(target.id) === (method === 'PUT' || method === 'DELETE')) {
            return write(target, options);
        } else if (target.list && LISTS[target.list].apply && method === 'PUT') {
            return write(target, options);
        }
        // Backups and the like should see everything
        if (target.path.startsWith('/api/data/') && (await waiting()).length) await upload();
        const res = await reach(input, options);
        if (res.ok && method !== 'GET') {
            if (target.path === '/api/auth/logout' || target.path.startsWith('/api/data/')) await forget();
            if (target.path.startsWith('/api/data/')) await keep(SESSION, { authenticated: true });
            if (target.path === '/api/auth/login') {
                await keep(SESSION, { authenticated: true });
                refresh().catch(() => {});
            }
        }
        return res;
    }

    /** Removes what is kept of the site's data, but not changes that wait. */
    async function forget() {
        writes += 1;
        for (const [key] of await store.entries('cache:')) await store.remove(key);
    }

    /** Uploads what waits and brings what is kept up to date. */
    async function refresh() {
        if (offline) await load(SESSION).catch(() => {});
        if (offline || !(await cached(SESSION))?.authenticated) return;
        await upload();
        for (const path of PRELOAD) {
            const { list, key } = parse(path);
            const entry = await store.get(`cache:${list || key}`);
            if (entry && now() - entry.at < FRESH_MS) continue;
            try {
                await load(path);
            } catch (error) {
                if (!error.status || error.status === 401) return;
            }
        }
        for (const [key, { at }] of await store.entries('cache:')) if (now() - at > KEEP_MS) await store.remove(key);
    }

    return {
        handle,
        refresh,
        noteCopies: (copies = []) => copies.forEach(({ from, id }) => movedTo.set(from, id)),
        checkEvery: CHECK_MS,
        /** The connection is back: tries at once instead of after the pause. */
        retry() {
            failedAt = 0;
            return refresh();
        },
        async status() {
            const ops = await allOps();
            return { offline, waiting: ops.filter((op) => !op.refused).length, refused: ops.filter((op) => op.refused) };
        },
        async retryRefused() {
            for (const { key, refused, ...op } of await allOps()) if (refused) await store.set(key, op);
            onChange();
            await upload();
        },
        async discardRefused() {
            for (const { key, refused } of await allOps()) if (refused) await store.remove(key);
            onChange();
        },
    };
}

/* ---------- In the desktop app ---------- */

const openDatabase = () => new Promise((resolve, reject) => {
    const open = indexedDB.open('offline', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('data');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
});

function databaseStore() {
    let database = null;
    const run = async (mode, task) => {
        database = database || openDatabase();
        const db = await database;
        return new Promise((resolve, reject) => {
            const transaction = db.transaction('data', mode);
            const result = task(transaction.objectStore('data'));
            transaction.oncomplete = () => resolve(result.result);
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    };
    return {
        get: (key) => run('readonly', (data) => data.get(key)),
        set: (key, value) => run('readwrite', (data) => data.put(value, key)),
        remove: (key) => run('readwrite', (data) => data.delete(key)),
        async entries(prefix) {
            const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
            let keys;
            const values = await run('readonly', (data) => {
                keys = data.getAllKeys(range);
                return data.getAll(range);
            });
            return keys.result.map((key, i) => [key, values[i]]);
        },
    };
}

/** One task of a name at a time, in all windows where the engine can do that. */
export function createLock() {
    if (globalThis.navigator?.locks) return (name, task) => navigator.locks.request(name, task);
    const last = new Map();
    return (name, task) => {
        const run = (last.get(name) || Promise.resolve()).then(task, task);
        last.set(name, run.catch(() => {}));
        return run;
    };
}

let current = null;
const listeners = new Set();

/** Calls back with nothing when the status may have changed, and with { uploaded, copies, refused } after an upload. */
export const onOfflineChange = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
export const offlineStatus = async () => (current ? current.status() : { offline: false, waiting: 0, refused: [] });
export const retryRefused = () => current?.retryRefused();
export const discardRefused = () => current?.discardRefused();

/** Puts itself under window.fetch. Without a place to keep things, all stays as it was. */
export async function startOffline({ copyTitle }) {
    if (!window.__DESKTOP__ || current) return;
    const store = databaseStore();
    try {
        await store.get('test');
    } catch (error) {
        console.warn('Offline use is not available:', error);
        return;
    }
    const channel = new BroadcastChannel('offline');
    const tell = (done) => listeners.forEach((listener) => listener(done));
    channel.onmessage = ({ data }) => {
        current.noteCopies(data?.copies);
        tell(data || undefined);
    };
    current = createOffline({
        request: window.fetch.bind(window),
        store,
        lock: createLock(),
        copyTitle,
        onChange: (done) => {
            tell(done);
            channel.postMessage(done || null);
        },
    });
    const { fetch } = window;
    window.fetch = (input, options) => (typeof input === 'string' && input.startsWith('/api/')
        ? current.handle(input, options) : fetch(input, options));
    const refresh = () => current.refresh().catch(() => {});
    window.addEventListener('online', () => current.retry().catch(() => {}));
    setInterval(refresh, current.checkEvery);
    setTimeout(refresh, 3000); // after the page itself has loaded
}
