const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const { READS_COLLECTION } = require('../notificationReads');

// Which dashboard notifications have been marked as read.
// Each notification has a key that changes when the notification itself changes
// (new due state, next occurrence, new day...), so a changed item shows up again.
const KEEP_DAYS = 120;
// A cold contact marked read is snoozed: it comes back after this many days if still cold
const COLD_SNOOZE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_KEY_LENGTH = 300;

function cleanKey(value) {
    const key = String(value || '').trim();
    return key && key.length <= MAX_KEY_LENGTH ? key : null;
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const coll = db.collection(READS_COLLECTION);

        if (req.method === 'GET') {
            // Drop marks old enough that their notification can no longer exist
            const now = Date.now();
            await coll.deleteMany({
                $or: [
                    { readAt: { $lt: new Date(now - KEEP_DAYS * DAY_MS) } },
                    { key: /^cold:/, readAt: { $lt: new Date(now - COLD_SNOOZE_DAYS * DAY_MS) } },
                ],
            });
            const docs = await coll.find({}, { projection: { key: 1 } }).toArray();
            return res.status(200).json(docs.map((doc) => doc.key));
        }

        if (req.method === 'PUT') {
            const body = req.body || {};
            const key = cleanKey(body.key);
            if (!key) return res.status(400).json({ error: 'A valid key is required' });

            if (body.read === false) {
                await coll.deleteOne({ key });
            } else {
                await coll.updateOne(
                    { key },
                    { $set: { key, readAt: new Date() } },
                    { upsert: true }
                );
            }
            return res.status(200).json({ key, read: body.read !== false });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Notifications API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
