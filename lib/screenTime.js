/**
 * Rules for screen time, shared by the API, the MCP tools and the admin page.
 *
 * An entry is one app, or one website in a browser, on one day:
 *   { app: 'chrome', name: 'Google Chrome', site: 'github.com', hours: { 9: 1260 } }  seconds by hour
 * Settings name it by key: "site:github.com", or "app:code" for anything that is not a website.
 * The tags are the user's own, and an app or website can have several. Whatever has none is UNTAGGED. Where time
 * may count only once, as in a stacked chart, it goes to one of them, the main tag.
 */
const MAX_ENTRIES = 1000;
const UNTAGGED = 'untagged';
const COLORS = 8; // --screen-time-1 to -8 in admin-screen-time.css
const MAX_TAGS = 50;
const MAX_TAG_NAME = 40;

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

function cleanEntries(entries) {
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
        if (!app || !Object.keys(hours).length) continue;
        out.push({ app, name: String(entry.name || app).trim().slice(0, 100), site, hours });
    }
    return out;
}

const cleanTagName = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TAG_NAME).trim();

/** The first colour no tag has yet, or the next in turn when all are taken. */
function freeColor(tags) {
    for (let color = 0; color < COLORS; color++) {
        if (!tags.some((tag) => tag.color === color)) return color;
    }
    return tags.length % COLORS;
}

/**
 * { tags: [{ id, name, color }], items: [{ key, tags?: [id], limit? }] }, without what is empty or gone.
 * Settings from when each item had one category, in the database or a backup, are read as tags.
 */
function cleanSettings({ tags, categories, items } = {}) {
    const kept = (tags || categories || []).filter(({ id, name }) => id && name).map(({ id, name, color }) => ({ id, name, color }));
    const known = new Set(kept.map(({ id }) => id));
    return {
        tags: kept,
        items: (items || []).map(({ key, tags: own, category, limit }) => {
            const item = { key };
            const chosen = [...new Set(Array.isArray(own) ? own : [category])].filter((id) => known.has(id));
            if (chosen.length) item.tags = chosen;
            const minutes = Math.round(Number(limit));
            if (minutes > 0) item.limit = Math.min(minutes, 24 * 60);
            return item;
        }).filter((item) => item.tags || item.limit),
    };
}

/**
 * Seconds over any number of recorded days. items: each app or site, most first. tags: the whole time of each tag,
 * so what has two counts in both. hourTags and perDay: by main tag only, which adds up to the total. The main tag is
 * the first one, or the first of the preferred.
 */
function summarize(days, settings = {}, preferred = []) {
    const byItem = new Map((settings.items || []).map((item) => [item.key, item]));
    const ids = [...(settings.tags || []).map(({ id }) => id), UNTAGGED];
    const none = () => Object.fromEntries(ids.map((id) => [id, 0]));
    const byKey = new Map();
    const hours = Array(24).fill(0);
    const hourTags = hours.map(none);
    const tags = none();
    const perDay = {};
    let total = 0;
    for (const { day, entries } of days) {
        for (const entry of entries) {
            const key = keyOf(entry);
            const { tags: chosen = [], limit = null } = byItem.get(key) || {};
            const counted = chosen.length ? chosen : [UNTAGGED];
            const mainTag = counted.find((id) => preferred.includes(id)) || counted[0];
            if (!byKey.has(key)) {
                byKey.set(key, { key, tags: chosen, mainTag, seconds: 0, name: entry.site || entry.name, app: entry.name, limit });
            }
            perDay[day] ||= none();
            for (const [hour, seconds] of Object.entries(entry.hours)) {
                byKey.get(key).seconds += seconds;
                hours[hour] += seconds;
                hourTags[hour][mainTag] += seconds;
                perDay[day][mainTag] += seconds;
                counted.forEach((id) => { tags[id] += seconds; });
                total += seconds;
            }
        }
    }
    return { total, tags, hours, hourTags, perDay, items: [...byKey.values()].sort((a, b) => b.seconds - a.seconds) };
}

/** The same days with only what has one of the chosen tags (none chosen: anything) and matches the search. */
function filterDays(days, settings, { tags = [], search = '' }) {
    const wanted = search.trim().toLowerCase();
    if (!tags.length && !wanted) return days;
    const names = new Map((settings.tags || []).map(({ id, name }) => [id, name.toLowerCase()]));
    const byItem = new Map((settings.items || []).map((item) => [item.key, item.tags || []]));
    const isWanted = (entry) => {
        const own = byItem.get(keyOf(entry)) || [];
        if (tags.length && !(own.length ? own : [UNTAGGED]).some((id) => tags.includes(id))) return false;
        return !wanted || [entry.site || '', entry.name.toLowerCase(), ...own.map((id) => names.get(id))].some((text) => text.includes(wanted));
    };
    return days.map((day) => ({ ...day, entries: day.entries.filter(isWanted) }));
}

module.exports = {
    UNTAGGED, MAX_TAGS, isDayKey, keyOf, cleanKey, cleanEntries, cleanTagName, freeColor, cleanSettings, summarize, filterDays,
};
