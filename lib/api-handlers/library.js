/**
 * The admin's Library: saved links, and uploaded PDFs, pictures, sound and video.
 *   GET    /api/library                → everything, newest first
 *   POST   /api/library                { url, name?, site? } → the saved link (existed: true if it was already there)
 *                                      { name, size, mime } → { id, chunkSize, chunkCount } for an upload
 *   PUT    /api/library/:id/chunks/:n  { data (base64) }
 *   POST   /api/library/:id/complete   checks every chunk arrived, then lists the file
 *   GET    /api/library/:id/chunks/:n  → that part of the file, as bytes
 *   PUT    /api/library/:id            any of { name, read, page }
 *   DELETE /api/library/:id
 *
 * Links are in library_links, uploads in files and file_chunks. A file is stored in pieces
 * because Vercel caps a request or response at 4.5 MB and MongoDB caps a document at 16 MB.
 * A piece's _id is "<file id>:<n>", so sending one again replaces it.
 */
const { ObjectId, Binary } = require('mongodb');
const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const { embedUrl, getLinkPreview } = require('../linkPreview');
const { cleanUrl } = require('../webAddress');

const LINKS = 'library_links';
const FILES = 'files';
const CHUNKS = 'file_chunks';
const CHUNK_SIZE = 2 * 1024 * 1024; // 2.7 MB as base64
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_NAME = 300;
const UNFINISHED_MS = 24 * 60 * 60 * 1000;

// Keep in step with FILE_TYPES in src/utils/libraryApi.js. Nothing here can run scripts (no SVG or HTML).
const ALLOWED_MIME = new Set([
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm',
    'video/mp4', 'video/webm', 'video/quicktime',
]);

const chunkFilter = (id) => ({ _id: { $regex: `^${id}:` } });
const chunkBytes = (file, n) => Math.min(CHUNK_SIZE, file.size - n * CHUNK_SIZE);

const cleanName = (value) =>
    String(value || '')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_NAME);

const shape = (doc) => {
    const item = {
        id: doc._id.toString(),
        name: doc.name,
        read: Boolean(doc.read),
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
    if (doc.url) {
        const embed = embedUrl(doc.url);
        return { ...item, source: 'link', type: embed ? 'video' : 'website', url: doc.url, site: doc.site, description: doc.description, image: doc.image, embed };
    }
    const mime = doc.mime || 'application/pdf';
    return {
        ...item,
        source: 'file',
        type: mime === 'application/pdf' ? 'pdf' : mime.split('/')[0],
        mime,
        size: doc.size,
        chunkCount: doc.chunkCount,
        page: doc.page || 1,
    };
};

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

async function saveLink(db, req, res) {
    const url = cleanUrl(req.body.url);
    if (!url) return res.status(400).json({ error: 'That is not a web address' });
    const links = db.collection(LINKS);
    const existing = await links.findOne({ url });
    if (existing) return res.status(200).json({ ...shape(existing), existed: true });

    const { hostname, pathname } = new URL(url);
    // Google News links lead to a page about Google News, not the story
    const { title, ...preview } = hostname === 'news.google.com'
        ? { title: '', description: '', image: '', site: 'Google News' }
        : await getLinkPreview(url);
    const now = new Date();
    const doc = {
        url,
        name: cleanName(req.body.name) || title || cleanName(`${hostname.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`),
        ...preview,
        site: cleanName(req.body.site) || preview.site,
        read: false,
        createdAt: now,
        updatedAt: now,
    };
    const { insertedId } = await links.insertOne(doc);
    return res.status(201).json(shape({ ...doc, _id: insertedId }));
}

async function createFile(db, req, res) {
    const name = cleanName(String(req.body?.name || '').replace(/[/\\]/g, ' '));
    const size = Number(req.body?.size);
    const mime = String(req.body?.mime || 'application/pdf').toLowerCase();
    if (!name) return res.status(400).json({ error: 'A web address or a file name is required' });
    if (!ALLOWED_MIME.has(mime)) return res.status(415).json({ error: 'This type of file is not supported' });
    if (!Number.isInteger(size) || size <= 0) return res.status(400).json({ error: 'The file is empty' });
    if (size > MAX_BYTES) return res.status(413).json({ error: 'The file is too large', maxBytes: MAX_BYTES });

    await removeUnfinished(db);
    const now = new Date();
    const doc = {
        name,
        mime,
        size,
        chunkCount: Math.ceil(size / CHUNK_SIZE),
        ready: false,
        read: false,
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
    if (n === 0 && file.mime === 'application/pdf' && !buffer.subarray(0, 1024).includes('%PDF-')) {
        return res.status(415).json({ error: 'This file is not a PDF' });
    }
    await db.collection(CHUNKS).replaceOne({ _id: `${file._id}:${n}` }, { data: new Binary(buffer) }, { upsert: true });
    return res.status(200).json({ ok: true });
}

async function handleChunk(db, file, n, req, res) {
    const index = Number(n);
    if (!/^\d+$/.test(n) || index >= file.chunkCount) return res.status(404).json({ error: 'No such part' });
    if (req.method === 'PUT') return saveChunk(db, file, index, req, res);
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const chunk = await db.collection(CHUNKS).findOne({ _id: `${file._id}:${index}` });
    if (!chunk) return res.status(404).json({ error: 'No such part' });
    res.setHeader('Content-Type', 'application/octet-stream');
    return res.status(200).send(Buffer.from(chunk.data.buffer));
}

async function completeFile(db, file, req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const count = await db.collection(CHUNKS).countDocuments(chunkFilter(file._id.toString()));
    if (count !== file.chunkCount) return res.status(409).json({ error: 'Some parts of the file are missing' });
    await db.collection(FILES).updateOne({ _id: file._id }, { $set: { ready: true, updatedAt: new Date() } });
    return res.status(200).json(shape(file));
}

async function updateItem(collection, doc, req, res) {
    const { name, read, page } = req.body || {};
    const changes = {};
    if (name !== undefined) {
        changes.name = cleanName(name);
        if (!changes.name) return res.status(400).json({ error: 'A name is required' });
    }
    if (read !== undefined) changes.read = read === true;
    if (page !== undefined) {
        if (!Number.isInteger(page) || page < 1) return res.status(400).json({ error: 'Invalid page' });
        changes.page = page;
    }
    if (!Object.keys(changes).length) return res.status(400).json({ error: 'Nothing to change' });
    changes.updatedAt = new Date();
    await collection.updateOne({ _id: doc._id }, { $set: changes });
    return res.status(200).json(shape({ ...doc, ...changes }));
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;

    try {
        const db = await connectToDatabase();
        const { id, n } = req.query || {};
        const { method } = req;

        if (!id) {
            if (method === 'GET') {
                const [links, files] = await Promise.all([
                    db.collection(LINKS).find({}).toArray(),
                    db.collection(FILES).find({ ready: true }).toArray(),
                ]);
                return res.status(200).json([...links, ...files].sort((a, b) => b.createdAt - a.createdAt).map(shape));
            }
            if (method === 'POST') return req.body?.url !== undefined ? await saveLink(db, req, res) : await createFile(db, req, res);
            return res.status(405).json({ error: 'Method not allowed' });
        }

        if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid id' });
        const _id = new ObjectId(id);
        const file = await db.collection(FILES).findOne({ _id });
        const link = file ? null : await db.collection(LINKS).findOne({ _id });
        const upload = n !== undefined || req.routePath.endsWith('/complete');
        if (upload ? !file : !file && !link) return res.status(404).json({ error: 'Library item not found' });

        if (n !== undefined) return await handleChunk(db, file, n, req, res);
        if (upload) return await completeFile(db, file, req, res);
        if (method === 'PUT') return await updateItem(db.collection(file ? FILES : LINKS), file || link, req, res);
        if (method === 'DELETE') {
            if (file) await removeFile(db, _id);
            else await db.collection(LINKS).deleteOne({ _id });
            return res.status(200).json({ ok: true });
        }
        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Library API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
