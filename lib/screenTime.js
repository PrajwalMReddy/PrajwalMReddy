/**
 * Rules for screen time, shared by the API, the MCP tools and the admin page.
 *
 * An entry is one app, or one website in a browser, on one day:
 *   { app: 'chrome', name: 'Google Chrome', site: 'github.com', hours: { 9: 1260 } }  seconds by hour
 * Settings name it by key: "site:github.com", or "app:code" for anything that is not a website.
 */
const KINDS = ['focus', 'neutral', 'distracting'];
const MAX_ENTRIES = 1000;

// A starting point; every one can be changed on the page
const DEFAULT_KINDS = {
    focus: [
        'app:code', 'app:cursor', 'app:devenv', 'app:idea64', 'app:pycharm64', 'app:windowsterminal', 'app:winword',
        'app:excel', 'app:powerpnt', 'app:onenote', 'app:obsidian', 'app:figma', 'app:claude', 'app:prajwal-reddy',
        'site:github.com', 'site:stackoverflow.com', 'site:developer.mozilla.org', 'site:docs.google.com',
        'site:claude.ai', 'site:scholar.google.com', 'site:arxiv.org', 'site:admin.prajwalmreddy.com',
        'site:overleaf.com',
    ],
    distracting: [
        'site:youtube.com', 'site:reddit.com', 'site:instagram.com', 'site:facebook.com', 'site:x.com',
        'site:twitter.com', 'site:tiktok.com', 'site:netflix.com', 'site:twitch.tv', 'site:primevideo.com',
        'site:hotstar.com', 'site:9gag.com', 'site:pinterest.com', 'site:discord.com',
        'app:steam', 'app:steamwebhelper', 'app:discord', 'app:netflix', 'app:epicgameslauncher',
    ],
};
const DEFAULT_KIND_OF = Object.fromEntries(
    Object.entries(DEFAULT_KINDS).flatMap(([kind, keys]) => keys.map((key) => [key, kind])),
);

function isDayKey(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const keyOf = ({ app, site }) => (site ? `site:${site}` : `app:${app}`);
const cleanKey = (key) => {
    const text = String(key || '').trim().toLowerCase().slice(0, 200);
    return /^(site|app):\S/.test(text) ? text : null;
};

function cleanEntries(entries, ignored = new Set()) {
    if (!Array.isArray(entries)) return [];
    const out = [];
    for (const entry of entries.slice(0, MAX_ENTRIES)) {
        const app = String(entry?.app || '').trim().toLowerCase().slice(0, 100);
        const site = String(entry?.site || '').trim().toLowerCase().slice(0, 200);
        const hours = {};
        Object.entries(entry?.hours || {}).forEach(([hour, seconds]) => {
            const value = Math.min(3600, Math.round(Number(seconds)));
            if (/^(1?\d|2[0-3])$/.test(hour) && value > 0) hours[hour] = value;
        });
        if (!app || !Object.keys(hours).length || ignored.has(keyOf({ app, site })) || ignored.has(`app:${app}`)) continue;
        out.push({ app, name: String(entry.name || app).trim().slice(0, 100), site, hours });
    }
    return out;
}

/** The settings of one app or site, or null when nothing differs from the defaults. */
function cleanItem({ key, kind, limit, ignored }) {
    const item = { key };
    if (KINDS.includes(kind) && kind !== (DEFAULT_KIND_OF[key] || 'neutral')) item.kind = kind;
    const minutes = Math.round(Number(limit));
    if (minutes > 0) item.limit = Math.min(minutes, 24 * 60);
    if (ignored) item.ignored = true;
    return Object.keys(item).length > 1 ? item : null;
}

/** Total seconds per app or site, most first, over any number of recorded days. */
function summarize(days, items = []) {
    const settings = Object.fromEntries(items.map((item) => [item.key, item]));
    const byKey = new Map();
    const hours = Array(24).fill(0);
    const focusHours = Array(24).fill(0);
    const hourKinds = hours.map(() => ({ focus: 0, neutral: 0, distracting: 0 }));
    const kinds = { focus: 0, neutral: 0, distracting: 0 };
    const perDay = {};
    let total = 0;
    for (const { day, entries } of days) {
        for (const entry of entries) {
            const key = keyOf(entry);
            const kind = settings[key]?.kind || DEFAULT_KIND_OF[key] || 'neutral';
            if (!byKey.has(key)) {
                byKey.set(key, {
                    key, kind, seconds: 0, name: entry.site || entry.name, app: entry.name, limit: settings[key]?.limit || null,
                });
            }
            perDay[day] ||= { focus: 0, neutral: 0, distracting: 0 };
            for (const [hour, seconds] of Object.entries(entry.hours)) {
                byKey.get(key).seconds += seconds;
                hours[hour] += seconds;
                hourKinds[hour][kind] += seconds;
                if (kind === 'focus') focusHours[hour] += seconds;
                kinds[kind] += seconds;
                perDay[day][kind] += seconds;
                total += seconds;
            }
        }
    }
    return { total, kinds, hours, focusHours, hourKinds, perDay, items: [...byKey.values()].sort((a, b) => b.seconds - a.seconds) };
}

module.exports = { KINDS, DEFAULT_KIND_OF, isDayKey, keyOf, cleanKey, cleanEntries, cleanItem, summarize };
