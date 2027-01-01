/**
 * Pictures for the website's content: the ones in public/, and the ones uploaded in the CMS.
 *   GET    /api/cms/upload?folder=   → { images }, newest first. folder: a folder of public/, 'uploads' or 'all'.
 *                                      Uploads are only listed for a signed-in admin.
 *   POST   /api/cms/upload           { name, data (base64) } → the new image
 *                                      (413: over MAX_BYTES, 415: not a picture, 507: no room left)
 *   DELETE /api/cms/upload?id=       unused=1: only if nothing on the site shows it (409 otherwise)
 *   GET    /api/cms/images/:id       → the picture, for everyone: its address is what the content stores
 *
 * Uploads are in the database (cms_images), as the site's own folder can't be written to once deployed.
 * The browser makes them small first (src/utils/cmsImages.js).
 */
const fs = require('fs');
const path = require('path');
const { ObjectId, Binary } = require('mongodb');
const { connectToDatabase } = require('../../db');
const { requireAuth, isAuthenticated } = require('../../auth');
const { roomLeft } = require('../../storage');

const COLLECTION = 'cms_images';
const UPLOADS = 'uploads';
const MAX_BYTES = 2 * 1024 * 1024; // keep in step with src/utils/cmsImages.js; 2.7 MB as base64
const MAX_NAME = 200;
const PUBLIC_DIR = path.resolve(__dirname, '../../../public');
const FOLDERS = ['photography', 'img', 'projects', 'research', 'blog'];
const EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif'];

// Told from the bytes themselves. Nothing here can run scripts (no SVG).
const TYPES = [
    { ext: 'jpg', mime: 'image/jpeg', matches: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
    { ext: 'png', mime: 'image/png', matches: (b) => b.subarray(0, 8).equals(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1')) },
    { ext: 'webp', mime: 'image/webp', matches: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
    { ext: 'gif', mime: 'image/gif', matches: (b) => /^GIF8[79]a$/.test(b.toString('latin1', 0, 6)) },
];

const shape = ({ _id, name, ext, size, createdAt }) => ({
    id: _id.toString(),
    filename: name,
    folder: UPLOADS,
    url: `/api/cms/images/${_id}.${ext}`,
    size,
    mtime: createdAt,
});

const inFolder = (folder) => {
    const dir = path.join(PUBLIC_DIR, folder);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
        .filter((file) => EXTENSIONS.includes(path.extname(file).toLowerCase()))
        .map((file) => {
            const { size, mtime } = fs.statSync(path.join(dir, file));
            return { filename: file, folder, relativePath: `${folder}/${file}`, url: `/${folder}/${file}`, size, mtime };
        });
};

async function list(req, res) {
    const { folder } = req.query;
    const folders = folder === UPLOADS ? [] : FOLDERS.includes(folder) ? [folder] : FOLDERS;
    const images = folders.flatMap(inFolder);
    if ((folder === UPLOADS || folder === 'all') && isAuthenticated(req)) {
        const db = await connectToDatabase();
        images.push(...(await db.collection(COLLECTION).find({}, { projection: { data: 0 } }).toArray()).map(shape));
    }
    return res.status(200).json({ images: images.sort((a, b) => new Date(b.mtime) - new Date(a.mtime)) });
}

async function show(req, res) {
    const [, id] = /^([a-f0-9]{24})(?:\.[a-z]+)?$/i.exec(req.query.id) || [];
    const image = id && await (await connectToDatabase()).collection(COLLECTION).findOne({ _id: new ObjectId(id) });
    if (!image) return res.status(404).json({ error: 'Image not found' });
    // A picture never changes under the same address, so browsers and Vercel can keep it
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.setHeader('Pragma', 'public');
    res.setHeader('Expires', new Date(Date.now() + 31536000000).toUTCString());
    res.setHeader('Content-Type', image.mime);
    return res.status(200).send(Buffer.from(image.data.buffer));
}

async function save(req, res) {
    const data = Buffer.from(String(req.body?.data || ''), 'base64');
    if (!data.length) return res.status(400).json({ error: 'Image data is required' });
    if (data.length > MAX_BYTES) return res.status(413).json({ error: 'The image is too large', maxBytes: MAX_BYTES });
    const type = TYPES.find(({ matches }) => matches(data));
    if (!type) return res.status(415).json({ error: 'This is not a JPEG, PNG, WebP or GIF picture' });
    const db = await connectToDatabase();
    if (data.length > await roomLeft(db)) return res.status(507).json({ error: 'There is no room left for this image' });
    const name = String(req.body.name || '').replace(/[\u0000-\u001f\u007f/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
    const doc = { name: name || `image.${type.ext}`, mime: type.mime, ext: type.ext, size: data.length, data: new Binary(data), createdAt: new Date() };
    const { insertedId } = await db.collection(COLLECTION).insertOne(doc);
    return res.status(201).json(shape({ ...doc, _id: insertedId }));
}

/** Whether any of the site's content has the picture, also within the text of a post. */
async function isUsed(db, id) {
    const names = (await db.listCollections({}, { nameOnly: true }).toArray())
        .map(({ name }) => name)
        .filter((name) => name.startsWith('cms_') && name !== COLLECTION);
    const contents = await Promise.all(names.map((name) => db.collection(name).find({}).toArray()));
    return JSON.stringify(contents).toLowerCase().includes(`/api/cms/images/${id.toLowerCase()}`);
}

async function remove(req, res) {
    const { id, unused } = req.query;
    if (!/^[a-f0-9]{24}$/i.test(id || '')) return res.status(400).json({ error: 'Invalid id' });
    const db = await connectToDatabase();
    if (unused && await isUsed(db, id)) return res.status(409).json({ error: 'The image is still used' });
    const { deletedCount } = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
    return deletedCount ? res.status(200).json({ ok: true }) : res.status(404).json({ error: 'Image not found' });
}

module.exports = async (req, res) => {
    try {
        if (req.method === 'GET') return await (req.routePath.startsWith('/api/cms/images/') ? show : list)(req, res);
        if (!requireAuth(req, res)) return undefined;
        if (req.routePath === '/api/cms/upload') {
            if (req.method === 'POST') return await save(req, res);
            if (req.method === 'DELETE') return await remove(req, res);
        }
        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('CMS images API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
