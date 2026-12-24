/**
 * One-time move of the choices the admin pages saved in the browser when they were at
 * www.prajwalmreddy.com/admin (note folders, day plan, filters, views, theme, language).
 * public/settings-bridge.html, on www, reads them there and posts them to the admin host.
 */
import { isAdminHost, siteHref } from './siteUrls';
import { readSharedSetting, writeSharedSetting } from './sharedSettings';

const DONE_KEY = 'admin_settings_carried_over';
const TRIES_KEY = 'admin_settings_carry_over_tries';
const MAX_TRIES = 3;
const TIMEOUT_MS = 3000;
const SHARED_KEYS = ['darkMode', 'language'];
const FOLDERS_KEY = 'admin_notes_custom_folders';
const PLANNER_KEY = 'admin_todo_day_planner_data';

const parse = (raw) => {
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
};

/** The value to keep, given what each host has. Nothing made on the new address is lost. */
export const mergeSetting = (key, oldRaw, newRaw) => {
    if (newRaw === null) return oldRaw;
    if (key === FOLDERS_KEY) {
        const [before, now] = [parse(oldRaw), parse(newRaw)];
        if (!Array.isArray(before)) return newRaw;
        if (!Array.isArray(now)) return oldRaw;
        const seen = new Set(now.map((folder) => JSON.stringify(folder)));
        return JSON.stringify([...now, ...before.filter((folder) => !seen.has(JSON.stringify(folder)))]);
    }
    if (key === PLANNER_KEY) {
        const [before, now] = [parse(oldRaw), parse(newRaw)];
        const nowIsNewer = now?.dateKey > (before?.dateKey ?? '');
        return now?.blocks?.length || nowIsNewer ? newRaw : oldRaw;
    }
    return oldRaw;
};

const requestOldSettings = () => new Promise((resolve) => {
    const url = siteHref('/settings-bridge.html');
    const frame = document.createElement('iframe');
    const finish = (values) => {
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        frame.remove();
        resolve(values);
    };
    const onMessage = (event) => {
        if (event.source !== frame.contentWindow || event.origin !== new URL(url).origin) return;
        if (event.data?.type === 'admin-settings') finish(event.data.values || {});
    };
    const timer = window.setTimeout(() => finish(null), TIMEOUT_MS);
    window.addEventListener('message', onMessage);
    frame.hidden = true;
    frame.src = url;
    document.body.appendChild(frame);
});

/** Runs before the app renders, since pages read these as they open. Never throws. */
export const carryOverSettings = async () => {
    try {
        if (!isAdminHost() || localStorage.getItem(DONE_KEY)) return;
        const tries = Number(localStorage.getItem(TRIES_KEY)) || 0;
        if (tries >= MAX_TRIES) return;
        localStorage.setItem(TRIES_KEY, String(tries + 1));

        const values = await requestOldSettings();
        if (!values) return;
        Object.entries(values).forEach(([key, value]) => {
            if (SHARED_KEYS.includes(key)) {
                if (readSharedSetting(key) !== null) return;
                writeSharedSetting(key, value);
                localStorage.setItem(key, value);
                return;
            }
            localStorage.setItem(key, mergeSetting(key, value, localStorage.getItem(key)));
        });
        localStorage.setItem(DONE_KEY, 'true');
        localStorage.removeItem(TRIES_KEY);
    } catch {
        /* storage is off: the app still opens, with default choices */
    }
};
