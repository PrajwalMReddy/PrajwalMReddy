/**
 * Listening to the Library's PDFs. A computer with the site open turns the pages into speech
 * (src/utils/speech/maker.js) and the audio is kept here, so that every device can play it.
 *   GET    /api/listening                  → [{ id, name }] of the PDFs that need pages just now, oldest request first
 *   GET    /api/library/:id/listening      → { voice, wanted, needed, next, pageCount, making, bytes, place, pages: [[page, seconds], …] }
 *                                          needed: a computer should prepare more; next: the page to begin with, or null
 *   PUT    /api/library/:id/listening      any of { wanted, voice, pageCount, place: { page, time, at } }
 *                                          Another voice removes the audio made so far.
 *   POST   /api/library/:id/listening      { maker } → { ok } keeps other computers from making the same book for a while;
 *                                          409 when another one has it. { maker, done: true } lets go of it.
 *   DELETE /api/library/:id/listening      removes the audio
 *   GET    /api/library/:id/audio/:page    → { seconds, marks, data (MP3, base64) }
 *   PUT    /api/library/:id/audio/:page    { format, voice, seconds, marks, data }; seconds 0 for a page with nothing to read
 *                                          → { ok, next }
 *
 * Only what comes next is prepared: once less than START_BELOW is ready after the place, pages are made until
 * FILL_TO is. What was heard is kept.
 *
 * marks: [[start in seconds, [[page, first text item, from, last item, to], …]], …], one for each sentence.
 * Audio is in file_audio as "<file id>:<page>". It can always be made again, so when room runs out the
 * books listened to longest ago lose theirs.
 */
const { ObjectId, Binary } = require('mongodb');
const { connectToDatabase } = require('../db');
const { requireAuth } = require('../auth');
const { roomLeft } = require('../storage');

const FILES = 'files';
const AUDIO = 'file_audio';
const VOICES = new Set(['am_michael', 'af_heart', 'bf_emma', 'bm_george']); // keep in step with VOICES in src/utils/listeningApi.js
const DEFAULT_VOICE = 'am_michael';
const FORMAT = 2; // of the audio; pages made before it (1 was silent) count as not made. Also in src/utils/listeningApi.js
const MAX_PAGES = 100000;
const MAX_AUDIO = 3 * 1024 * 1024; // of one page; Vercel takes 4.5 MB, and base64 adds a third
const MAX_MARKS = 512 * 1024; // as JSON
const KEEP_FREE = 40 * 1024 * 1024; // for everything else on the site
const TURN_MS = 5 * 60 * 1000;
const START_BELOW = 60 * 60; // seconds of audio
const FILL_TO = 2 * 60 * 60;

const isNumber = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const isPage = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_PAGES;
const isRange = (range) => Array.isArray(range) && range.length === 5 && range.every((n) => Number.isInteger(n) && n >= 0);
const isMark = (mark) => Array.isArray(mark) && mark.length === 2 && isNumber(mark[0]) && Array.isArray(mark[1]) && mark[1].every(isRange);
const audioOf = (id) => ({ _id: { $regex: `^${id}:` } });

const removeAudio = (db, id) => db.collection(AUDIO).deleteMany(audioOf(id));

const pagesOf = (db, file) => db.collection(AUDIO).find({ ...audioOf(file._id), format: FORMAT }, { projection: { seconds: 1, bytes: 1 } }).toArray();
const numberOf = (page) => Number(page._id.split(':')[1]);

/** The first page after the place that is not made yet, or null when there is enough, or nothing more, to listen to. */
function nextPage({ page: from, listening = {} }, pages, enough) {
    const { place, pageCount = 0 } = listening;
    const made = new Map(pages.map((page) => [numberOf(page), page.seconds]));
    let ahead = -(place?.time || 0);
    for (let page = place?.page || from || 1; page <= pageCount && ahead < enough; page++) {
        if (!made.has(page)) return page;
        ahead += made.get(page);
    }
    return null;
}
// How long the book is, is not known until a computer has opened it
const isNeeded = (file, pages) => Boolean(file.listening?.wanted) && (!file.listening.pageCount || nextPage(file, pages, START_BELOW) !== null);

async function describe(db, file) {
    const pages = await pagesOf(db, file);
    const { voice = DEFAULT_VOICE, wanted = false, pageCount = 0, place = null, turn } = file.listening || {};
    return {
        voice,
        wanted,
        needed: isNeeded(file, pages),
        next: nextPage(file, pages, FILL_TO),
        pageCount,
        place,
        making: Boolean(turn && turn.until > new Date()),
        bytes: pages.reduce((sum, page) => sum + (page.bytes || 0), 0),
        pages: pages.map((page) => [numberOf(page), page.seconds]).sort((a, b) => a[0] - b[0]),
    };
}

async function update(db, file, body = {}) {
    const { wanted, voice, pageCount, place } = body;
    const changes = {};
    if (voice !== undefined) {
        if (!VOICES.has(voice)) return 'Unknown voice';
        changes.voice = voice;
    }
    if (pageCount !== undefined) {
        if (!isPage(pageCount)) return 'Invalid number of pages';
        changes.pageCount = pageCount;
    }
    if (wanted !== undefined) {
        changes.wanted = wanted === true;
        if (changes.wanted) changes.wantedAt = new Date();
    }
    if (place !== undefined) {
        if (!isPage(place?.page) || !isNumber(place.time) || !isNumber(place.at)) return 'Invalid place';
        // A device that was offline may send an older place later
        if (!(file.listening?.place?.at > place.at)) changes.place = { page: place.page, time: place.time, at: Math.min(place.at, Date.now()) };
    }
    const before = file.listening?.voice || DEFAULT_VOICE;
    if (changes.voice && changes.voice !== before) await removeAudio(db, file._id);
    const fields = Object.fromEntries(Object.entries(changes).map(([key, value]) => [`listening.${key}`, value]));
    if (Object.keys(fields).length) await db.collection(FILES).updateOne({ _id: file._id }, { $set: fields });
    return null;
}

async function takeTurn(db, file, { maker, done } = {}) {
    if (typeof maker !== 'string' || !/^[\w-]{8,64}$/.test(maker)) return false;
    const now = new Date();
    const mine = { _id: file._id, $or: [{ 'listening.turn.maker': maker }, { 'listening.turn.until': { $not: { $gt: now } } }] };
    if (done) {
        await db.collection(FILES).updateOne({ _id: file._id, 'listening.turn.maker': maker }, { $unset: { 'listening.turn': '' } });
        return true;
    }
    const { matchedCount } = await db.collection(FILES).updateOne(mine, { $set: { 'listening.turn': { maker, until: new Date(now.getTime() + TURN_MS) } } });
    return matchedCount === 1;
}

/** Makes room for more audio, at the cost of the books listened to longest ago. */
async function makeRoom(db, file, bytes) {
    if (await roomLeft(db) - bytes > KEEP_FREE) return true;
    const others = await db.collection(FILES).find({ _id: { $ne: file._id }, listening: { $exists: true } }).toArray();
    const usedAt = ({ listening }) => Math.max(listening.place?.at || 0, listening.wantedAt?.getTime() || 0);
    for (const other of others.sort((a, b) => usedAt(a) - usedAt(b))) {
        const { deletedCount } = await removeAudio(db, other._id);
        // Not asked for any more, or two books would take turns pushing each other out
        await db.collection(FILES).updateOne({ _id: other._id }, { $set: { 'listening.wanted': false } });
        if (deletedCount && await roomLeft(db) - bytes > KEEP_FREE) return true;
    }
    return false;
}

async function handleAudio(db, file, page, req, res) {
    if (!/^[1-9]\d*$/.test(page) || !isPage(Number(page))) return res.status(404).json({ error: 'No such page' });
    const _id = `${file._id}:${Number(page)}`;
    if (req.method === 'GET') {
        const audio = await db.collection(AUDIO).findOne({ _id, format: FORMAT });
        if (!audio) return res.status(404).json({ error: 'This page has no audio yet' });
        const data = audio.data ? Buffer.from(audio.data.buffer).toString('base64') : '';
        return res.status(200).json({ seconds: audio.seconds, marks: audio.marks, data });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed' });
    const { format, voice, seconds, marks, data } = req.body || {};
    if (format !== FORMAT) return res.status(400).json({ error: 'Reload the site to prepare audio' });
    // Made before another voice was chosen
    if (voice !== (file.listening?.voice || DEFAULT_VOICE)) return res.status(409).json({ error: 'Another voice was chosen' });
    const buffer = Buffer.from(String(data || ''), 'base64');
    if (!isNumber(seconds) || !Array.isArray(marks) || !marks.every(isMark) || Boolean(seconds) !== Boolean(buffer.length)) {
        return res.status(400).json({ error: 'Invalid audio' });
    }
    if (buffer.length > MAX_AUDIO || JSON.stringify(marks).length > MAX_MARKS) return res.status(413).json({ error: 'Too much audio for one page' });
    if (!(await makeRoom(db, file, buffer.length))) return res.status(507).json({ error: 'There is no room left for the audio' });
    const audio = { format, seconds, marks, bytes: buffer.length, ...(buffer.length && { data: new Binary(buffer) }) };
    await db.collection(AUDIO).replaceOne({ _id }, audio, { upsert: true });
    return res.status(200).json({ ok: true, next: nextPage(file, await pagesOf(db, file), FILL_TO) });
}

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;
    try {
        const db = await connectToDatabase();
        const { id, page } = req.query || {};
        const { method } = req;
        if (!id) {
            if (method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
            const files = await db.collection(FILES).find({ ready: true, 'listening.wanted': true }, { projection: { name: 1, page: 1, listening: 1 } }).toArray();
            const needed = await Promise.all(files.map(async (file) => isNeeded(file, await pagesOf(db, file))));
            return res.status(200).json(files
                .filter((_, i) => needed[i])
                .sort((a, b) => a.listening.wantedAt - b.listening.wantedAt)
                .map((file) => ({ id: file._id.toString(), name: file.name })));
        }
        if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid id' });
        const file = await db.collection(FILES).findOne({ _id: new ObjectId(id), ready: true, mime: 'application/pdf' });
        if (!file) return res.status(404).json({ error: 'PDF not found' });
        if (page !== undefined) return await handleAudio(db, file, page, req, res);

        if (method === 'GET') return res.status(200).json(await describe(db, file));
        if (method === 'PUT') {
            const error = await update(db, file, req.body);
            return error ? res.status(400).json({ error }) : res.status(200).json({ ok: true });
        }
        if (method === 'POST') {
            return await takeTurn(db, file, req.body) ? res.status(200).json({ ok: true }) : res.status(409).json({ error: 'Another computer is preparing this' });
        }
        if (method === 'DELETE') {
            await db.collection(FILES).updateOne({ _id: file._id }, { $set: { 'listening.wanted': false } });
            await removeAudio(db, file._id);
            return res.status(200).json({ ok: true });
        }
        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error('Listening API error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
