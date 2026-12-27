const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const crypto = require('crypto');
const {
    UNTAGGED, MAX_TAGS, isDayKey, cleanTagName, cleanEntries, cleanKey, cleanSettings, freeColor,
} = require('../screenTime');

/**
 * Screen time recorded by the desktop app (desktop/src/usage.rs):
 *   GET    /api/screen-time?from=&to=     recorded days, and the settings
 *   PUT    /api/screen-time/days/:id      one day of one computer (id: <device>_<YYYY-MM-DD>)
 *   PUT    /api/screen-time/settings      any of these; answers with all the settings
 *                                           { tag: { id?, name } }   adds one, or renames the one with the id
 *                                           { removeTag: id }        takes it off everything
 *                                           { item: { key, tags: [id], limit } }   tags are all it has from now on
 * The app always sends a whole day, so sending it again changes nothing.
 */
const DAYS = 'screen_time';
const SETTINGS = 'screen_time_settings';
const SETTINGS_ID = 'settings';
const MAX_DAYS = 400;

async function readSettings(db) {
    const doc = await db.collection(SETTINGS).findOne({ _id: SETTINGS_ID });
    return cleanSettings(doc || {});
}

async function saveSettings(db, body) {
    const { tags, items } = await readSettings(db);
    if (body.tag) {
        const { id } = body.tag;
        const name = cleanTagName(body.tag.name);
        const old = tags.find((tag) => tag.id === id);
        const isSame = (other) => other.toLowerCase() === name.toLowerCase();
        if (!name) return { error: 'A name is required' };
        if (id && !old) return { error: 'No such tag' };
        if (isSame(UNTAGGED) || tags.some((tag) => tag !== old && isSame(tag.name))) return { error: 'There is already a tag with that name' };
        if (old) old.name = name;
        else if (tags.length >= MAX_TAGS) return { error: `At most ${MAX_TAGS} tags` };
        else tags.push({ id: crypto.randomBytes(6).toString('hex'), name, color: freeColor(tags) });
    }
    if (body.removeTag) {
        const index = tags.findIndex(({ id }) => id === body.removeTag);
        if (index >= 0) tags.splice(index, 1);
    }
    if (body.item) {
        const key = cleanKey(body.item.key);
        if (!key) return { error: 'An item key such as "site:example.com" or "app:code" is required' };
        const chosen = body.item.tags;
        if (chosen !== undefined && !(Array.isArray(chosen) && chosen.every((id) => tags.some((tag) => tag.id === id)))) return { error: 'No such tag' };
        const index = items.findIndex((item) => item.key === key);
        const [old] = index >= 0 ? items.splice(index, 1) : [];
        items.push({ ...old, ...body.item, key });
    }
    const settings = cleanSettings({ tags, items });
    await db.collection(SETTINGS).updateOne(
        { _id: SETTINGS_ID },
        { $set: { ...settings, updatedAt: new Date() }, $unset: { categories: '' } },
        { upsert: true },
    );
    return { settings };
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const route = req.routePath.replace(/^\/api\/screen-time\/?/, '');
        const body = req.body || {};

        if (!route && req.method === 'GET') {
            const { from, to } = req.query;
            if (!isDayKey(from) || !isDayKey(to) || from > to) {
                return res.status(400).json({ error: 'from and to must be dates (YYYY-MM-DD), from not after to' });
            }
            const [days, settings] = await Promise.all([
                db.collection(DAYS).find({ day: { $gte: from, $lte: to } }).sort({ day: -1 }).limit(MAX_DAYS).toArray(),
                readSettings(db),
            ]);
            return res.status(200).json({
                days: days.map(({ day, device, deviceName, entries }) => ({ day, device, deviceName, entries })),
                settings,
            });
        }

        if (route === 'settings' && req.method === 'PUT') {
            const { settings, error } = await saveSettings(db, body);
            return error ? res.status(400).json({ error }) : res.status(200).json(settings);
        }

        const match = route.match(/^days\/([a-z0-9]{8,32})_(\d{4}-\d{2}-\d{2})$/);
        if (match && req.method === 'PUT') {
            const [, device, day] = match;
            if (!isDayKey(day)) return res.status(400).json({ error: 'A valid date (YYYY-MM-DD) is required' });
            const entries = cleanEntries(body.entries);
            const deviceName = String(body.deviceName || '').trim().slice(0, 80);
            await db.collection(DAYS).updateOne(
                { _id: `${device}_${day}` },
                { $set: { day, device, deviceName, entries, updatedAt: new Date() } },
                { upsert: true },
            );
            return res.status(200).json({ saved: entries.length });
        }

        return res.status(route && !match && route !== 'settings' ? 404 : 405).json({ error: 'Not available' });
    } catch (error) {
        console.error('Screen time API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
