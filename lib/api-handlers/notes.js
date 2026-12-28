const { connectToDatabase } = require('../../lib/db');
const { requireAuth } = require('../../lib/auth');
const { alreadySent, sentId } = require('../sentId');
const { sweepNoteMedia } = require('../noteMedia');

const COLLECTION = 'notes';

function cleanFolder(folder) {
    if (!folder) return '';
    return String(folder).trim().replace(/^\/+|\/+$/g, '');
}

// A note's FireScript definitions: plain text, kept to a sensible size.
const MAX_DEFINITIONS = 20000;
function cleanDefinitions(text) {
    return typeof text === 'string' ? text.slice(0, MAX_DEFINITIONS) : '';
}

function normalizeNote(doc) {
    return {
        id: doc._id.toString(),
        title: String(doc.title || '').trim(),
        content: String(doc.content || ''),
        blocks: Array.isArray(doc.blocks) ? doc.blocks : null,
        folder: cleanFolder(doc.folder),
        archived: doc.archived === true,
        pinned: doc.pinned === true,
        linkedNote: doc.linkedNote ? String(doc.linkedNote) : '',
        canvasRows:
            typeof doc.canvasRows === 'number'
                ? Math.max(20, Math.min(300, doc.canvasRows))
                : parseInt(doc.canvasRows, 10) || 20,
        // FireScript definitions for the note's linked fields: let and struct lines.
        definitions: cleanDefinitions(doc.definitions),
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    };
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const collection = db.collection(COLLECTION);

        if (req.method === 'GET') {
            const [notes] = await Promise.all([
                collection.find().sort({ updatedAt: -1, createdAt: -1, _id: -1 }).toArray(),
                sweepNoteMedia(db),
            ]);

            return res.status(200).json(notes.map(normalizeNote));
        }

        if (req.method === 'POST') {
            const again = await alreadySent(collection, req);
            if (again) return res.status(201).json(normalizeNote(again));

            const { title, content, blocks, folder, pinned, canvasRows, definitions } = req.body || {};
            const trimmedTitle = String(title || '').trim();

            if (!trimmedTitle) {
                return res.status(400).json({ error: 'Note title is required' });
            }

            const now = new Date();
            const doc = {
                ...sentId(req),
                title: trimmedTitle,
                content: String(content || ''),
                blocks: Array.isArray(blocks) ? blocks : null,
                folder: cleanFolder(folder),
                archived: false,
                pinned: pinned === true,
                linkedNote: '',
                canvasRows:
                    typeof canvasRows === 'number'
                        ? Math.max(20, Math.min(300, canvasRows))
                        : parseInt(canvasRows, 10) || 20,
                definitions: cleanDefinitions(definitions),
                createdAt: now,
                updatedAt: now,
            };

            const result = await collection.insertOne(doc);
            return res.status(201).json(normalizeNote({ _id: result.insertedId, ...doc }));
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Notes API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
