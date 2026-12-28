const { ObjectId } = require('mongodb');
const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const { alreadySent, sentId } = require('../sentId');
const { removeReadMarks } = require('../notificationReads');

// Reminders: one-time dates and recurring ones (birthdays, bills, appointments).
// Handles both /api/reminders and /api/reminders/:id (id arrives in req.query.id).
const COLLECTION = 'recurring_reminders';
const REPEATS = ['none', 'yearly', 'monthly', 'weekly'];
const DEFAULT_REPEAT = 'none';
const DEFAULT_LEAD_DAYS = 3;

function isValidDateKey(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// Returns { value } or { error }
function sanitize(body, existing = {}) {
    const merged = { ...existing, ...body };
    const title = String(merged.title || '').trim().slice(0, 200);
    if (!title) return { error: 'Title is required' };

    const repeat = REPEATS.includes(merged.repeat) ? merged.repeat : DEFAULT_REPEAT;

    const date = String(merged.date || '').slice(0, 10);
    if (!isValidDateKey(date)) return { error: 'A valid date (YYYY-MM-DD) is required' };

    const leadRaw = Number(merged.leadDays);
    const leadDays = Number.isFinite(leadRaw) && leadRaw >= 0
        ? Math.min(Math.round(leadRaw), 60)
        : DEFAULT_LEAD_DAYS;

    const note = String(merged.note || '').trim().slice(0, 500);

    return { value: { title, repeat, date, leadDays, note } };
}

function serialize(doc) {
    return {
        id: doc._id.toString(),
        title: doc.title,
        repeat: doc.repeat,
        date: doc.date,
        leadDays: doc.leadDays,
        note: doc.note || '',
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    };
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const coll = db.collection(COLLECTION);
        const id = req.query?.id;

        if (!id) {
            if (req.method === 'GET') {
                const docs = await coll.find().sort({ title: 1 }).toArray();
                return res.status(200).json(docs.map(serialize));
            }

            if (req.method === 'POST') {
                const again = await alreadySent(coll, req);
                if (again) return res.status(201).json(serialize(again));
                const { value, error } = sanitize(req.body || {});
                if (error) return res.status(400).json({ error });
                const now = new Date();
                const doc = { ...sentId(req), ...value, createdAt: now, updatedAt: now };
                const result = await coll.insertOne(doc);
                return res.status(201).json(serialize({ _id: result.insertedId, ...doc }));
            }

            return res.status(405).json({ error: 'Method not allowed' });
        }

        if (!ObjectId.isValid(id)) {
            return res.status(400).json({ error: 'Invalid id' });
        }
        const _id = new ObjectId(id);

        if (req.method === 'PUT') {
            const existing = await coll.findOne({ _id });
            if (!existing) return res.status(404).json({ error: 'Not found' });
            const { value, error } = sanitize(req.body || {}, existing);
            if (error) return res.status(400).json({ error });
            const update = { ...value, updatedAt: new Date() };
            await coll.updateOne({ _id }, { $set: update });
            return res.status(200).json(serialize({ ...existing, ...update }));
        }

        if (req.method === 'DELETE') {
            const result = await coll.deleteOne({ _id });
            if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });
            await removeReadMarks(db, 'reminder', _id);
            return res.status(200).json({ success: true });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Reminders API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
