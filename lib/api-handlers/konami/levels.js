const { requireAuth } = require('../../auth');
const { connectToDatabase } = require('../../db');

// Levels for the hidden platformer. Stored like other site content: cms_konami { _id: 'current', data }.
// An older copy may sit in { _id: 'levels', levels }; it is read only if 'current' is missing
// and is removed on the next save.
const COLLECTION = 'cms_konami';

module.exports = async (req, res) => {
    if (req.method === 'GET') {
        try {
            const db = await connectToDatabase();
            const current = await db.collection(COLLECTION).findOne({ _id: 'current' });
            if (current && Array.isArray(current.data)) {
                return res.status(200).json(current.data);
            }
            const legacy = await db.collection(COLLECTION).findOne({ _id: 'levels' });
            return res.status(200).json(legacy && Array.isArray(legacy.levels) ? legacy.levels : []);
        } catch (err) {
            console.error('Konami levels GET error:', err.message);
            return res.status(500).json({ error: 'Failed to load levels' });
        }
    }

    if (req.method === 'POST') {
        if (!requireAuth(req, res)) return;

        const { levels } = req.body || {};
        if (!Array.isArray(levels)) {
            return res.status(400).json({ error: 'Payload must include an array of levels' });
        }

        try {
            const db = await connectToDatabase();
            await db.collection(COLLECTION).updateOne(
                { _id: 'current' },
                { $set: { data: levels, updatedAt: new Date() } },
                { upsert: true }
            );
            await db.collection(COLLECTION).deleteOne({ _id: 'levels' });
            return res.status(200).json({ success: true, count: levels.length });
        } catch (err) {
            console.error('Konami levels POST error:', err.message);
            return res.status(500).json({ error: `Failed to save levels: ${err.message}` });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
};
