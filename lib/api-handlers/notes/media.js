/**
 * Voice memo recordings for notes.
 *   POST   /api/notes/media      { noteId, mime, data (base64), duration } → { id }
 *   GET    /api/notes/media/:id  → { id, mime, data (base64), duration }
 *   DELETE /api/notes/media/:id
 */
const { ObjectId, Binary } = require('mongodb');
const { connectToDatabase } = require('../../db');
const { requireAuth } = require('../../auth');
const { alreadySent, sentId } = require('../../sentId');
const { MEDIA_COLLECTION, isMediaId } = require('../../noteMedia');

// A five-minute memo at the recorder's bit rate is about 1.2 MB. The cap leaves room for
// that while keeping one recording, sent as base64 (upload, playback, backup page), well
// under Vercel's 4.5 MB request and response limit.
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME = /^audio\/(webm|ogg|mp4|mpeg|aac|wav|x-m4a)(;\s*codecs=[\w.,"' -]+)?$/i;

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const media = db.collection(MEDIA_COLLECTION);
        const { id } = req.query || {};

        if (!id && req.method === 'POST') {
            const again = await alreadySent(media, req);
            if (again) return res.status(201).json({ id: again._id.toString(), size: again.size, duration: again.duration });

            const { noteId, mime, data, duration } = req.body || {};
            const type = String(mime || '').trim();
            if (!ALLOWED_MIME.test(type)) {
                return res.status(400).json({ error: 'Unsupported audio type' });
            }
            const base64 = String(data || '').replace(/^data:[^,]*,/, '');
            if (!base64 || !/^[A-Za-z0-9+/=\s]+$/.test(base64)) {
                return res.status(400).json({ error: 'Audio data is required' });
            }
            const buffer = Buffer.from(base64, 'base64');
            if (!buffer.length) return res.status(400).json({ error: 'Audio data is required' });
            if (buffer.length > MAX_BYTES) return res.status(413).json({ error: 'Recording is too large' });

            const doc = {
                ...sentId(req),
                noteId: noteId ? String(noteId) : '',
                kind: 'audio',
                mime: type,
                data: new Binary(buffer),
                size: buffer.length,
                duration: Math.max(0, Math.min(3600, Number(duration) || 0)),
                createdAt: new Date(),
            };
            const result = await media.insertOne(doc);
            return res.status(201).json({ id: result.insertedId.toString(), size: doc.size, duration: doc.duration });
        }

        if (!id) return res.status(405).json({ error: 'Method not allowed' });
        if (!isMediaId(id)) return res.status(400).json({ error: 'Invalid media id' });
        const _id = new ObjectId(id);

        if (req.method === 'GET') {
            const doc = await media.findOne({ _id });
            if (!doc) return res.status(404).json({ error: 'Recording not found' });
            const bytes = doc.data && doc.data.buffer ? Buffer.from(doc.data.buffer) : Buffer.alloc(0);
            return res.status(200).json({
                id,
                mime: doc.mime,
                data: bytes.toString('base64'),
                duration: doc.duration || 0,
            });
        }

        if (req.method === 'DELETE') {
            await media.deleteOne({ _id });
            return res.status(200).json({ id });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Note media API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
