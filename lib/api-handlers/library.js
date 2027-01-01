/**
 * The admin's Library: saved links, and uploaded PDFs, pictures, sound and video.
 *   GET    /api/library                → everything, newest first
 *   POST   /api/library                { url, name?, site?, tags?, folder? } → the saved link (existed: true if it was already there)
 *                                        An address of a PDF saves the PDF as a file with its url. If that fails it is
 *                                        saved as a link, with pdfProblem: 'failed', 'tooLarge' or 'noRoom'. Sending it again
 *                                        tries again, and then replaced is the id of the link that became a file.
 *                                      { name, size, mime, tags?, folder? } → { id, chunkSize, chunkCount } for an upload
 *                                        (413: over MAX_BYTES, 507: no room left)
 *   PUT    /api/library/:id/chunks/:n  { data (base64) }
 *   POST   /api/library/:id/complete   checks every chunk arrived, then lists the file
 *   GET    /api/library/:id/chunks/:n  → that part of the file, as bytes
 *   GET    /api/library/:id/words/:page → { lines }, the words read from a scanned page, or null if it wasn't read yet
 *   PUT    /api/library/:id/words/:page { lines } (made by src/components/admin/library/scannedText.js)
 *   PUT    /api/library/:id            any of { name, read, page, tags, folder }
 *   DELETE /api/library/:id
 *
 * Links are in library_links, uploads in files and file_chunks. A file is stored in pieces
 * because Vercel caps a request or response at 4.5 MB and MongoDB caps a document at 16 MB.
 * A piece's _id is "<file id>:<n>", so sending one again replaces it. The words of scanned pages are
 * in file_words, with "<file id>:<page>". Listening to PDFs is in listening.js, with its audio in file_audio.
 */
const { ObjectId, Binary } = require('mongodb');
const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const { embedUrl, getLinkPreview } = require('../linkPreview');
const { sentId } = require('../sentId');
const { roomLeft } = require('../storage');
const { cleanUrl } = require('../webAddress');
const { hasAudio } = require('./listening');

const LINKS = 'library_links';
const FILES = 'files';
const CHUNKS = 'file_chunks';
const WORDS = 'file_words';
const AUDIO = 'file_audio';
const CHUNK_SIZE = 2 * 1024 * 1024; // 2.7 MB as base64
const MAX_BYTES = 200 * 1024 * 1024;
const MAX_NAME = 300;
const MAX_FOLDER = 200;
const MAX_TAGS = 50;
const MAX_TAG = 60;
const MAX_PAGES = 100000;
const MAX_WORDS_LENGTH = 1024 * 1024; // of one page, as JSON
const UNFINISHED_MS = 24 * 60 * 60 * 1000;

// Keep in step with FILE_TYPES in src/utils/libraryApi.js. Nothing here can run scripts (no SVG or HTML).
const ALLOWED_MIME = new Set([
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm',
    'video/mp4', 'video/webm', 'video/quicktime',
]);

// Pieces of a file, or the words of its pages
const chunkFilter = (id) => ({ _id: { $regex: `^${id}:` } });
const chunkBytes = (file, n) => Math.min(CHUNK_SIZE, file.size - n * CHUNK_SIZE);

const cleanName = (value) =>
    String(value || '')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_NAME);

// Written as in Notes: "Work" or "Work/Ideas", and '' for none
const cleanFolder = (value) => cleanName(value).slice(0, MAX_FOLDER).replace(/^[/\s]+|[/\s]+$/g, '');

// Text or a list, "#" and commas allowed, with no repeats
const cleanTags = (value) => {
    const tags = new Map();
    [value ?? []].flat().flatMap((tag) => String(tag ?? '').split(',')).forEach((part) => {
        const tag = cleanName(cleanName(part).replace(/^#/, '')).slice(0, MAX_TAG);
        if (tag && !tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
    });
    return [...tags.values()].slice(0, MAX_TAGS);
};

const shape = (doc) => {
    const item = {
        id: doc._id.toString(),
        name: doc.name,
        read: Boolean(doc.read),
        tags: doc.tags || [],
        folder: doc.folder || '',
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
    if (doc.url && !doc.mime) {
        const embed = embedUrl(doc.url);
        return { ...item, source: 'link', type: embed ? 'video' : 'website', url: doc.url, site: doc.site, description: doc.description, image: doc.image, embed };
    }
    const mime = doc.mime || 'application/pdf';
    return {
        ...item,
        source: 'file',
        // A PDF downloaded from the web
        url: doc.url,
        site: doc.site,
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
    await db.collection(WORDS).deleteMany(chunkFilter(_id.toString()));
    await db.collection(AUDIO).deleteMany(chunkFilter(_id.toString()));
}

async function removeUnfinished(db) {
    const old = await db.collection(FILES)
        .find({ ready: false, createdAt: { $lt: new Date(Date.now() - UNFINISHED_MS) } }, { projection: { _id: 1 } })
        .toArray();
    for (const doc of old) await removeFile(db, doc._id);
}

// The PDF header may follow a little other data, so look through the first kilobyte.
const startsAsPdf = (buffer) => buffer.subarray(0, 1024).includes('%PDF-');

const putChunk = (db, id, n, buffer) =>
    db.collection(CHUNKS).replaceOne({ _id: `${id}:${n}` }, { data: new Binary(buffer) }, { upsert: true });

const TOO_LARGE = 'tooLarge';
const NO_ROOM = 'noRoom';

/** Downloads a PDF into the Library piece by piece, so it is never in memory whole. */
async function savePdf(db, pdf, details) {
    try {
        if (pdf.size > MAX_BYTES) return { pdfProblem: TOO_LARGE };
        await removeUnfinished(db);
        const room = await roomLeft(db);
        if ((pdf.size || 1) > room) return { pdfProblem: NO_ROOM };
        // Asked for again after the first try was cut off half way
        if (details._id) await removeFile(db, details._id);
        const doc = { ...details, mime: 'application/pdf', size: 0, chunkCount: 0, ready: false };
        const { insertedId } = await db.collection(FILES).insertOne(doc);
        try {
            let parts = [];
            let waiting = 0;
            const flush = async (length) => {
                const all = Buffer.concat(parts, waiting);
                if (!doc.chunkCount && !startsAsPdf(all)) throw new Error('Not a PDF');
                await putChunk(db, insertedId, doc.chunkCount, all.subarray(0, length));
                doc.chunkCount += 1;
                parts = [all.subarray(length)];
                waiting = all.length - length;
            };
            for await (const part of pdf.stream) {
                parts.push(part);
                waiting += part.length;
                doc.size += part.length;
                if (doc.size > MAX_BYTES) throw Object.assign(new Error('Too large'), { problem: TOO_LARGE });
                if (doc.size > room) throw Object.assign(new Error('No room left'), { problem: NO_ROOM });
                while (waiting >= CHUNK_SIZE) await flush(CHUNK_SIZE);
            }
            if (waiting || !doc.size) await flush(waiting);
            doc.ready = true;
            const { size, chunkCount, ready } = doc;
            await db.collection(FILES).updateOne({ _id: insertedId }, { $set: { size, chunkCount, ready } });
            return { file: { ...doc, _id: insertedId } };
        } catch (error) {
            console.warn('PDF not saved:', error.message);
            await removeFile(db, insertedId);
            return { pdfProblem: error.problem || 'failed' };
        }
    } finally {
        pdf.close();
    }
}

/** Something that is already saved, with any new tags added to it. It goes into the folder if it is in none. */
async function alreadySaved(collection, doc, tags, folder) {
    const all = cleanTags([...(doc.tags || []), ...tags]);
    const changes = {};
    if (all.length !== (doc.tags || []).length) changes.tags = all;
    if (folder && !doc.folder) changes.folder = folder;
    if (!Object.keys(changes).length) return { ...shape(doc), existed: true };
    changes.updatedAt = new Date();
    await collection.updateOne({ _id: doc._id }, { $set: changes });
    return { ...shape({ ...doc, ...changes }), existed: true };
}

async function saveLink(db, req, res) {
    const url = cleanUrl(req.body.url);
    if (!url) return res.status(400).json({ error: 'That is not a web address' });
    const tags = cleanTags(req.body.tags);
    const folder = cleanFolder(req.body.folder);
    const links = db.collection(LINKS);
    const file = await db.collection(FILES).findOne({ url, ready: true });
    if (file) return res.status(200).json(await alreadySaved(db.collection(FILES), file, tags, folder));
    const existing = await links.findOne({ url });
    // A PDF saved only as a link gets another try
    if (existing && !/pdf/i.test(url)) return res.status(200).json(await alreadySaved(links, existing, tags, folder));

    const { hostname, pathname } = new URL(url);
    // Google News links lead to a page about Google News, not the story
    const { title, pdf, ...preview } = hostname === 'news.google.com'
        ? { title: '', description: '', image: '', site: 'Google News' }
        : await getLinkPreview(url);
    const now = new Date();
    let pdfProblem = pdf === null ? 'failed' : undefined;
    if (pdf) {
        const saved = await savePdf(db, pdf, {
            ...sentId(req),
            url,
            name: existing?.name || cleanName(req.body.name) || cleanName(pdf.name.replace(/[/\\]/g, ' ')) || hostname,
            site: preview.site,
            read: existing?.read || false,
            tags: cleanTags([...(existing?.tags || []), ...tags]),
            folder: existing?.folder || folder,
            createdAt: existing?.createdAt || now,
            updatedAt: now,
        });
        if (saved.file) {
            if (existing) await links.deleteOne({ _id: existing._id });
            return res.status(201).json({ ...shape(saved.file), replaced: existing?._id.toString() });
        }
        ({ pdfProblem } = saved);
    }
    if (existing) return res.status(200).json({ ...(await alreadySaved(links, existing, tags, folder)), pdfProblem });

    const doc = {
        ...sentId(req),
        url,
        name: cleanName(req.body.name) || title || cleanName(`${hostname.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`),
        ...preview,
        site: cleanName(req.body.site) || preview.site,
        read: false,
        tags,
        folder,
        createdAt: now,
        updatedAt: now,
    };
    const { insertedId } = await links.insertOne(doc);
    return res.status(201).json({ ...shape({ ...doc, _id: insertedId }), pdfProblem });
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
    if (size > await roomLeft(db)) return res.status(507).json({ error: 'There is no room left for this file' });
    const now = new Date();
    const doc = {
        name,
        mime,
        size,
        chunkCount: Math.ceil(size / CHUNK_SIZE),
        ready: false,
        read: false,
        tags: cleanTags(req.body.tags),
        folder: cleanFolder(req.body.folder),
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
    if (n === 0 && file.mime === 'application/pdf' && !startsAsPdf(buffer)) {
        return res.status(415).json({ error: 'This file is not a PDF' });
    }
    await putChunk(db, file._id, n, buffer);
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

const isPart = (n) => typeof n === 'number' && Number.isFinite(n);
const isLine = (line) => Array.isArray(line) && line.length === 3 && isPart(line[0]) && isPart(line[1]) && Array.isArray(line[2])
    && line[2].every((word) => Array.isArray(word) && word.length === 3 && typeof word[0] === 'string' && isPart(word[1]) && isPart(word[2]));

async function handleWords(db, file, page, req, res) {
    if (!/^[1-9]\d*$/.test(page) || Number(page) > MAX_PAGES) return res.status(404).json({ error: 'No such page' });
    const _id = `${file._id}:${Number(page)}`;
    if (req.method === 'GET') {
        const saved = await db.collection(WORDS).findOne({ _id });
        return res.status(200).json({ lines: saved ? saved.lines : null });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed' });
    const lines = req.body?.lines;
    if (!Array.isArray(lines) || !lines.every(isLine)) return res.status(400).json({ error: 'Invalid words' });
    if (JSON.stringify(lines).length > MAX_WORDS_LENGTH) return res.status(413).json({ error: 'Too many words' });
    await db.collection(WORDS).replaceOne({ _id }, { lines }, { upsert: true });
    return res.status(200).json({ ok: true });
}

async function completeFile(db, file, req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const count = await db.collection(CHUNKS).countDocuments(chunkFilter(file._id.toString()));
    if (count !== file.chunkCount) return res.status(409).json({ error: 'Some parts of the file are missing' });
    await db.collection(FILES).updateOne({ _id: file._id }, { $set: { ready: true, updatedAt: new Date() } });
    return res.status(200).json(shape(file));
}

async function updateItem(collection, doc, req, res) {
    const { name, read, page, tags, folder } = req.body || {};
    const changes = {};
    if (name !== undefined) {
        changes.name = cleanName(name);
        if (!changes.name) return res.status(400).json({ error: 'A name is required' });
    }
    if (read !== undefined) changes.read = read === true;
    if (tags !== undefined) changes.tags = cleanTags(tags);
    if (folder !== undefined) changes.folder = cleanFolder(folder);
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
        const { id, n, page } = req.query || {};
        const { method } = req;

        if (!id) {
            if (method === 'GET') {
                const [links, files] = await Promise.all([
                    db.collection(LINKS).find({}).toArray(),
                    db.collection(FILES).find({ ready: true }).toArray(),
                ]);
                const withAudio = await Promise.all(files.map((file) => hasAudio(db, file)));
                const items = [...links.map(shape), ...files.map((file, i) => ({ ...shape(file), hasAudio: withAudio[i] }))];
                return res.status(200).json(items.sort((a, b) => b.createdAt - a.createdAt));
            }
            if (method === 'POST') return req.body?.url !== undefined ? await saveLink(db, req, res) : await createFile(db, req, res);
            return res.status(405).json({ error: 'Method not allowed' });
        }

        if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid id' });
        const _id = new ObjectId(id);
        const file = await db.collection(FILES).findOne({ _id });
        const link = file ? null : await db.collection(LINKS).findOne({ _id });
        const words = req.routePath.includes('/words/');
        const upload = n !== undefined || req.routePath.endsWith('/complete');
        if (upload || words ? !file : !file && !link) return res.status(404).json({ error: 'Library item not found' });

        if (n !== undefined) return await handleChunk(db, file, n, req, res);
        if (words) return await handleWords(db, file, page, req, res);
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
