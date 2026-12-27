/**
 * Rules for screen time, shared by the API, the MCP tools and the admin page.
 *
 * An entry is one app, or one website in a browser, on one day:
 *   { app: 'chrome', name: 'Google Chrome', site: 'github.com', hours: { 9: 1260 } }  seconds by hour
 * Settings name it by key: "site:github.com", or "app:code" for anything that is not a website.
 * The categories are the user's own; whatever has none is in OTHER. Each item has one category, and any number of tags,
 * which are plain words as in To-do and Networking.
 */
const MAX_ENTRIES = 1000;
const OTHER = 'other';
const COLORS = 8; // --screen-time-1 to -8 in admin-screen-time.css
const MAX_CATEGORIES = 50;
const MAX_CATEGORY_NAME = 40;
const MAX_TAGS = 20; // of one item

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

const cleanCategoryName = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_NAME).trim();

/** The first colour no category has yet, or the next in turn when all are taken. */
function freeColor(categories) {
    for (let color = 0; color < COLORS; color++) {
        if (!categories.some((category) => category.color === color)) return color;
    }
    return categories.length % COLORS;
}

/** Tags without "#", empty ones and repeats. */
function cleanTags(tags) {
    const out = new Map();
    for (const tag of Array.isArray(tags) ? tags : []) {
        const name = cleanCategoryName(String(tag || '').trim().replace(/^#+/, ''));
        if (name && !out.has(name.toLowerCase())) out.set(name.toLowerCase(), name);
    }
    return [...out.values()].slice(0, MAX_TAGS);
}

/**
 * { categories: [{ id, name, color }], items: [{ key, category?, tags?: [name], limit? }] }, without what is empty or gone.
 * On 27 December 2026 tags were for a short time saved with ids in a list of their own (tags): they are read as names.
 */
function cleanSettings({ categories, tags: named, items } = {}) {
    const kept = (categories || []).filter(({ id, name }) => id && name).map(({ id, name, color }) => ({ id, name, color }));
    const names = Array.isArray(named) ? new Map(named.map(({ id, name }) => [id, name])) : null;
    return {
        categories: kept,
        items: (items || []).map(({ key, category, tags, limit }) => {
            const item = { key };
            if (kept.some(({ id }) => id === category)) item.category = category;
            const own = cleanTags(names && Array.isArray(tags) ? tags.map((id) => names.get(id)) : tags);
            if (own.length) item.tags = own;
            const minutes = Math.round(Number(limit));
            if (minutes > 0) item.limit = Math.min(minutes, 24 * 60);
            return item;
        }).filter((item) => item.category || item.tags || item.limit),
    };
}

/** Total seconds per app or site, most first, and per category id, over any number of recorded days. */
function summarize(days, settings = {}) {
    const byItem = Object.fromEntries((settings.items || []).map((item) => [item.key, item]));
    const known = (settings.categories || []).map(({ id }) => id);
    const none = () => Object.fromEntries([...known, OTHER].map((id) => [id, 0]));
    const byKey = new Map();
    const hours = Array(24).fill(0);
    const hourCategories = hours.map(none);
    const categories = none();
    const perDay = {};
    let total = 0;
    for (const { day, entries } of days) {
        for (const entry of entries) {
            const key = keyOf(entry);
            const chosen = byItem[key]?.category;
            const category = known.includes(chosen) ? chosen : OTHER;
            if (!byKey.has(key)) {
                byKey.set(key, {
                    key,
                    category,
                    tags: byItem[key]?.tags || [],
                    seconds: 0,
                    name: entry.site || entry.name,
                    app: entry.name,
                    limit: byItem[key]?.limit || null,
                });
            }
            perDay[day] ||= none();
            for (const [hour, seconds] of Object.entries(entry.hours)) {
                byKey.get(key).seconds += seconds;
                hours[hour] += seconds;
                hourCategories[hour][category] += seconds;
                categories[category] += seconds;
                perDay[day][category] += seconds;
                total += seconds;
            }
        }
    }
    return { total, categories, hours, hourCategories, perDay, items: [...byKey.values()].sort((a, b) => b.seconds - a.seconds) };
}

/** The same days with only what has one of the chosen tags (lower case; none chosen: anything) and matches the search. */
function filterDays(days, settings, { tags = [], search = '' }) {
    const wanted = search.trim().toLowerCase();
    if (!tags.length && !wanted) return days;
    const categories = new Map((settings.categories || []).map(({ id, name }) => [id, name]));
    const byItem = new Map((settings.items || []).map((item) => [item.key, item]));
    const isWanted = (entry) => {
        const item = byItem.get(keyOf(entry)) || {};
        const own = item.tags || [];
        if (tags.length && !own.some((tag) => tags.includes(tag.toLowerCase()))) return false;
        return !wanted || [entry.site || '', entry.name, categories.get(item.category) || '', ...own].some((text) => text.toLowerCase().includes(wanted));
    };
    return days.map((day) => ({ ...day, entries: day.entries.filter(isWanted) }));
}

module.exports = {
    OTHER, MAX_CATEGORIES, isDayKey, keyOf, cleanKey, cleanEntries, cleanCategoryName, freeColor, cleanTags, cleanSettings, summarize,
    filterDays,
};
