const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const { KINDS, isDayKey, cleanEntries, cleanItem, cleanKey } = require('../screenTime');

/**
 * Screen time recorded by the desktop app (desktop/src/usage.rs):
 *   GET    /api/screen-time?from=&to=     recorded days, and the settings
 *   PUT    /api/screen-time/days/:id      one day of one computer (id: <device>_<YYYY-MM-DD>)
 *   PUT    /api/screen-time/settings      { paused } or { item: { key, kind, limit, ignored } }
 *   DELETE /api/screen-time               everything recorded; the settings stay
 * The app always sends a whole day, so sending it again changes nothing.
 */
const DAYS = 'screen_time';
const SETTINGS = 'screen_time_settings';
const SETTINGS_ID = 'settings';
const MAX_DAYS = 400;

async function readSettings(db) {
    const doc = await db.collection(SETTINGS).findOne({ _id: SETTINGS_ID });
    return { paused: Boolean(doc?.paused), items: doc?.items || [] };
}

async function saveSettings(db, body) {
    const settings = await readSettings(db);
    if (typeof body.paused === 'boolean') settings.paused = body.paused;
    if (body.item) {
        const key = cleanKey(body.item.key);
        if (!key) return { error: 'An item key such as "site:example.com" or "app:code" is required' };
        if (body.item.kind && !KINDS.includes(body.item.kind)) return { error: `Kind must be one of: ${KINDS.join(', ')}` };
        const old = settings.items.find((item) => item.key === key);
        settings.items = settings.items.filter((item) => item.key !== key);
        const item = cleanItem({ ...old, ...body.item, key });
        if (item) settings.items.push(item);
    }
    await db.collection(SETTINGS).updateOne(
        { _id: SETTINGS_ID },
        { $set: { ...settings, updatedAt: new Date() } },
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

        if (!route && req.method === 'DELETE') {
            const { deletedCount } = await db.collection(DAYS).deleteMany({});
            return res.status(200).json({ deleted: deletedCount });
        }

        if (route === 'settings' && req.method === 'PUT') {
            const { settings, error } = await saveSettings(db, body);
            return error ? res.status(400).json({ error }) : res.status(200).json(settings);
        }

        const match = route.match(/^days\/([a-z0-9]{8,32})_(\d{4}-\d{2}-\d{2})$/);
        if (match && req.method === 'PUT') {
            const [, device, day] = match;
            if (!isDayKey(day)) return res.status(400).json({ error: 'A valid date (YYYY-MM-DD) is required' });
            // Things chosen not to be recorded are dropped here too, in case the app hasn't heard yet
            const { items } = await readSettings(db);
            const ignored = new Set(items.filter((item) => item.ignored).map((item) => item.key));
            const entries = cleanEntries(body.entries, ignored);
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
