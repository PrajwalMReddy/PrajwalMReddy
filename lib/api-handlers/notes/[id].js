const { ObjectId } = require('mongodb');
const { connectToDatabase } = require('../../../lib/db');
const { requireAuth } = require('../../../lib/auth');
const { removeNoteMedia, sweepNoteMedia } = require('../../../lib/noteMedia');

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

    const { id } = req.query;
    if (!id || !ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid note id' });
    }

    try {
        const db = await connectToDatabase();
        const collection = db.collection(COLLECTION);
        const _id = new ObjectId(id);

        if (req.method === 'PUT') {
            const { title, content, blocks, archived, folder, linkedNote, pinned, canvasRows, definitions } = req.body || {};
            const update = {};

            const isContentModified =
                title !== undefined ||
                content !== undefined ||
                blocks !== undefined ||
                folder !== undefined ||
                linkedNote !== undefined ||
                canvasRows !== undefined ||
                definitions !== undefined;

            if (isContentModified) {
                update.updatedAt = new Date();
            }

            if (canvasRows !== undefined) {
                const parsed = parseInt(canvasRows, 10);
                if (!isNaN(parsed)) {
                    update.canvasRows = Math.max(20, Math.min(300, parsed));
                }
            }

            if (title !== undefined) {
                const trimmedTitle = String(title || '').trim();
                if (!trimmedTitle) {
                    return res.status(400).json({ error: 'Note title is required' });
                }
                update.title = trimmedTitle;
            }

            if (content !== undefined) {
                update.content = String(content || '');
            }

            if (blocks !== undefined) {
                update.blocks = Array.isArray(blocks) ? blocks : null;
            }

            if (definitions !== undefined) {
                update.definitions = cleanDefinitions(definitions);
            }

            if (folder !== undefined) {
                update.folder = cleanFolder(folder);
            }

            if (archived !== undefined) {
                if (typeof archived !== 'boolean') {
                    return res.status(400).json({ error: 'Archived must be a boolean' });
                }
                update.archived = archived;
            }

            if (pinned !== undefined) {
                if (typeof pinned !== 'boolean') {
                    return res.status(400).json({ error: 'Pinned must be a boolean' });
                }
                update.pinned = pinned;
            }

            if (linkedNote !== undefined) {
                update.linkedNote = linkedNote ? String(linkedNote) : '';
            }

            const result = await collection.updateOne(
                { _id },
                { $set: update }
            );

            if (result.matchedCount === 0) {
                return res.status(404).json({ error: 'Note not found' });
            }

            const updatedDoc = await collection.findOne({ _id });

            if (!updatedDoc) {
                return res.status(404).json({ error: 'Note not found' });
            }

            // Voice memos the note no longer shows are tidied up after a grace period
            if (blocks !== undefined) await sweepNoteMedia(db);

            return res.status(200).json(normalizeNote(updatedDoc));
        }

        if (req.method === 'DELETE') {
            const note = await collection.findOneAndDelete({ _id }, { includeResultMetadata: false });
            if (!note) {
                return res.status(404).json({ error: 'Note not found' });
            }
            await removeNoteMedia(db, note);

            return res.status(200).json({ id });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Note item API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
