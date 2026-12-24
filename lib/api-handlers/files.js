/**
 * PDFs uploaded on the admin's Files page.
 *   GET    /api/files                → the uploaded files, newest first
 *   POST   /api/files                { name, size } → { id, chunkSize, chunkCount }
 *   PUT    /api/files/:id/chunks/:n  { data (base64) }
 *   POST   /api/files/:id/complete   checks every chunk arrived, then lists the file
 *   GET    /api/files/:id/chunks/:n  → that part of the file, as bytes
 *   PUT    /api/files/:id            { name }
 *   DELETE /api/files/:id
 *
 * A file is stored in pieces because Vercel caps a request or response at 4.5 MB and MongoDB
 * caps a document at 16 MB. A piece's _id is "<file id>:<n>", so sending one again replaces it.
 */
const { ObjectId, Binary } = require('mongodb');
const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');

const FILES = 'files';
const CHUNKS = 'file_chunks';
const CHUNK_SIZE = 2 * 1024 * 1024; // 2.7 MB as base64
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_NAME = 200;
const UNFINISHED_MS = 24 * 60 * 60 * 1000;

const chunkFilter = (id) => ({ _id: { $regex: `^${id}:` } });
const chunkBytes = (file, n) => Math.min(CHUNK_SIZE, file.size - n * CHUNK_SIZE);

const cleanName = (value) =>
    String(value || '')
        .replace(/[\u0000-\u001f\u007f/\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_NAME);

const shape = (doc) => ({
    id: doc._id.toString(),
    name: doc.name,
    size: doc.size,
    chunkCount: doc.chunkCount,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
});

async function removeFile(db, _id) {
    // The entry goes first: pieces left behind by a failure are invisible, a listed file without pieces is not.
    await db.collection(FILES).deleteOne({ _id });
    await db.collection(CHUNKS).deleteMany(chunkFilter(_id.toString()));
}

async function removeUnfinished(db) {
    const old = await db.collection(FILES)
        .find({ ready: false, createdAt: { $lt: new Date(Date.now() - UNFINISHED_MS) } }, { projection: { _id: 1 } })
        .toArray();
    for (const doc of old) await removeFile(db, doc._id);
}

async function createFile(db, req, res) {
    const name = cleanName(req.body?.name);
    const size = Number(req.body?.size);
    if (!name) return res.status(400).json({ error: 'A file name is required' });
    if (!Number.isInteger(size) || size <= 0) return res.status(400).json({ error: 'The file is empty' });
    if (size > MAX_BYTES) return res.status(413).json({ error: 'The file is too large', maxBytes: MAX_BYTES });

    await removeUnfinished(db);
    const now = new Date();
    const doc = {
        name,
        mime: 'application/pdf',
        size,
        chunkCount: Math.ceil(size / CHUNK_SIZE),
        ready: false,
        createdAt: now,
        updatedAt: now,
    };
    const { insertedId } = await db.collection(FILES).insertOne(doc);
    return res.status(201).json({ id: insertedId.toString(), chunkSize: CHUNK_SIZE, chunkCount: doc.chunkCount });
}

async function saveChunk(db, file, n, req, res) {
    if (file.ready) return res.status(409).json({ error: 'This file is already uploaded' });
    const buffer = Buffer.from(String(req.body?.data || ''), 'base64');
    if (buffer.length !== chunkBytes(file, n)) return res.status(400).json({ error: 'This part of the file is incomplete' });
    // The PDF header may follow a little other data, so look through the first kilobyte.
    if (n === 0 && !buffer.subarray(0, 1024).includes('%PDF-')) {
        return res.status(415).json({ error: 'Only PDF files can be uploaded' });
    }
    await db.collection(CHUNKS).replaceOne({ _id: `${file._id}:${n}` }, { data: new Binary(buffer) }, { upsert: true });
    return res.status(200).json({ ok: true });
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const files = db.collection(FILES);
        const { id, n } = req.query || {};
        const { method } = req;

        if (!id) {
            if (method === 'GET') {
                const docs = await files.find({ ready: true }).sort({ createdAt: -1 }).toArray();
                return res.status(200).json(docs.map(shape));
            }
            if (method === 'POST') return await createFile(db, req, res);
            return res.status(405).json({ error: 'Method not allowed' });
        }

        if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid file id' });
        const _id = new ObjectId(id);
        const file = await files.findOne({ _id });
        if (!file) return res.status(404).json({ error: 'File not found' });

        if (n !== undefined) {
            const index = Number(n);
            if (!/^\d+$/.test(n) || index >= file.chunkCount) return res.status(404).json({ error: 'No such part' });
            if (method === 'PUT') return await saveChunk(db, file, index, req, res);
            if (method === 'GET') {
                const chunk = await db.collection(CHUNKS).findOne({ _id: `${file._id}:${index}` });
                if (!chunk) return res.status(404).json({ error: 'No such part' });
                res.setHeader('Content-Type', 'application/octet-stream');
                return res.status(200).send(Buffer.from(chunk.data.buffer));
            }
            return res.status(405).json({ error: 'Method not allowed' });
        }

        if (req.routePath.endsWith('/complete')) {
            if (method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
            const count = await db.collection(CHUNKS).countDocuments(chunkFilter(file._id.toString()));
            if (count !== file.chunkCount) return res.status(409).json({ error: 'Some parts of the file are missing' });
            await files.updateOne({ _id }, { $set: { ready: true, updatedAt: new Date() } });
            return res.status(200).json(shape(file));
        }

        if (method === 'PUT') {
            const name = cleanName(req.body?.name);
            if (!name) return res.status(400).json({ error: 'A file name is required' });
            const updatedAt = new Date();
            await files.updateOne({ _id }, { $set: { name, updatedAt } });
            return res.status(200).json(shape({ ...file, name, updatedAt }));
        }
        if (method === 'DELETE') {
            await removeFile(db, _id);
            return res.status(200).json({ ok: true });
        }
        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Files API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
