const { ObjectId } = require('mongodb');
const { connectToDatabase } = require('../../db');
const { requireAuth } = require('../../auth');
const { alreadySent, sentId } = require('../../sentId');
const { PEOPLE_COLLECTION, INTERACTIONS_COLLECTION, normalizeInteraction } = require('../../networking');

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const interactionsColl = db.collection(INTERACTIONS_COLLECTION);
        const peopleColl = db.collection(PEOPLE_COLLECTION);

        if (req.method === 'GET') {
            const { personId, limit } = req.query || {};
            const filter = {};
            if (personId) {
                filter.personId = String(personId);
            }

            const queryLimit = Math.min(Number(limit || 50), 100);
            const docs = await interactionsColl
                .find(filter)
                .sort({ date: -1, createdAt: -1 })
                .limit(queryLimit)
                .toArray();

            return res.status(200).json(docs.map(normalizeInteraction));
        }

        if (req.method === 'POST') {
            const again = await alreadySent(interactionsColl, req);
            if (again) return res.status(201).json(normalizeInteraction(again));

            const body = req.body || {};
            const personId = String(body.personId || '').trim();
            const summary = String(body.summary || '').trim();
            const date = body.date ? String(body.date).trim().slice(0, 10) : new Date().toISOString().slice(0, 10);

            if (!ObjectId.isValid(personId)) {
                return res.status(400).json({ error: 'A valid person ID is required' });
            }
            if (!summary) {
                return res.status(400).json({ error: 'Interaction summary is required' });
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(date).getTime())) {
                return res.status(400).json({ error: 'Date must be YYYY-MM-DD' });
            }
            const person = await peopleColl.findOne({ _id: new ObjectId(personId) }, { projection: { _id: 1 } });
            if (!person) {
                return res.status(404).json({ error: 'Person not found' });
            }

            const now = new Date();
            const doc = {
                ...sentId(req),
                personId,
                date,
                type: String(body.type || 'meeting').trim(),
                summary,
                notes: String(body.notes || '').trim(),
                followUpNotes: String(body.followUpNotes || '').trim(),
                createdAt: now,
                updatedAt: now,
            };
            const result = await interactionsColl.insertOne(doc);

            // Most recent interaction date on the person (follow-ups are changed through PUT /people/:id)
            const latest = await interactionsColl.find({ personId }).sort({ date: -1, createdAt: -1 }).limit(1).next();
            await peopleColl.updateOne(
                { _id: new ObjectId(personId) },
                { $set: { lastInteractionAt: new Date(latest ? latest.date : date), updatedAt: now } }
            );

            return res.status(201).json(normalizeInteraction({ _id: result.insertedId, ...doc }));
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Networking Interactions API error:', error);
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
};
