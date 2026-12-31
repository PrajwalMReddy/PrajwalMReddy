/**
 * Saves the CMS's sections one at a time, in order. A newer version of a section replaces one still
 * waiting, and what could not be saved is tried again until it is, also after leaving the CMS page.
 */
const RETRY_MS = 5000;

const waiting = new Map(); // type → { data, messages }
const running = new Map(); // type → the promise of its saving
const failed = new Set();
const listeners = new Set();
let status = 'idle'; // 'idle' | 'saving' | 'saved' | 'failed'

const warnBeforeLeaving = (event) => {
    event.preventDefault();
    event.returnValue = '';
};

const update = () => {
    const busy = waiting.size + running.size > 0;
    status = failed.size ? 'failed' : busy ? 'saving' : 'saved';
    window[busy ? 'addEventListener' : 'removeEventListener']('beforeunload', warnBeforeLeaving);
    listeners.forEach((listener) => listener());
};

const post = async (type, data) => {
    const res = await fetch('/api/cms/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ type, data }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
};

async function run(type, { onSaved, onFailed }) {
    while (waiting.has(type)) {
        const job = waiting.get(type);
        waiting.delete(type);
        try {
            await post(type, job.data);
            failed.delete(type);
            onSaved(type, job.messages);
        } catch (error) {
            const newer = waiting.get(type);
            waiting.set(type, newer ? { ...newer, messages: [...job.messages, ...newer.messages] } : job);
            if (!failed.has(type)) onFailed(type, error);
            failed.add(type);
            update();
            await new Promise((resolve) => { setTimeout(resolve, RETRY_MS); });
        }
    }
}

export const saveSection = (type, data, message, handlers) => {
    const messages = [...(waiting.get(type)?.messages || []), ...(message ? [message] : [])];
    waiting.set(type, { data, messages });
    if (!running.has(type)) {
        running.set(type, run(type, handlers).finally(() => {
            running.delete(type);
            update();
        }));
    }
    update();
};

/** Waits for what is being saved now, so that a section isn't loaded in its older version. */
export const savesSettled = () => new Promise((resolve) => {
    const check = () => {
        if (failed.size || !running.size) {
            listeners.delete(check);
            resolve();
        }
    };
    listeners.add(check);
    check();
});

/** What the server doesn't have yet: { type: data } */
export const unsavedSections = () => Object.fromEntries([...waiting].map(([type, { data }]) => [type, data]));

export const onSaveStatus = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const saveStatus = () => status;
