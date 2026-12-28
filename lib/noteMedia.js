/**
 * Recordings for the notes' voice memo widget live in their own collection, so the notes list
 * stays small. A widget keeps only the recording's id (block.mediaId).
 *
 * Deleting a note removes its recordings at once. A recording that no note uses for another reason
 * (its widget was removed, or its note was never saved) is marked, and removed a day later: until
 * then an undo brings the widget back with its sound.
 */
const { ObjectId } = require('mongodb');

const MEDIA_COLLECTION = 'note_media';
const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;

const mediaIdsOf = (note) => (note?.blocks || []).map((block) => block?.mediaId).filter(Boolean).map(String);

// A copied note points at the same recording, so every note counts.
async function usedMediaIds(db) {
    const notes = await db
        .collection('notes')
        .find({ 'blocks.mediaId': { $exists: true } }, { projection: { 'blocks.mediaId': 1 } })
        .toArray();
    return new Set(notes.flatMap(mediaIdsOf));
}

/** Removes the recordings of a note that has just been deleted, except those another note uses. */
async function removeNoteMedia(db, note) {
    const media = db.collection(MEDIA_COLLECTION);
    const shown = mediaIdsOf(note).filter(isMediaId).map((id) => new ObjectId(id));
    const owned = await media
        .find({ $or: [{ noteId: note._id.toString() }, { _id: { $in: shown } }] }, { projection: { _id: 1 } })
        .toArray();
    if (!owned.length) return;
    const used = await usedMediaIds(db);
    const unused = owned.map((doc) => doc._id).filter((id) => !used.has(id.toString()));
    if (unused.length) await media.deleteMany({ _id: { $in: unused } });
}

/** Marks recordings no note uses, and removes those marked over a day ago. */
async function sweepNoteMedia(db) {
    try {
        const media = db.collection(MEDIA_COLLECTION);
        const all = await media.find({}, { projection: { _id: 1, orphanedAt: 1 } }).toArray();
        if (!all.length) return;
        const used = await usedMediaIds(db);

        const now = Date.now();
        const idsWhere = (test) => all.filter((doc) => test(doc, used.has(doc._id.toString()))).map((doc) => doc._id);
        const toMark = idsWhere((doc, isUsed) => !isUsed && !doc.orphanedAt);
        const toKeep = idsWhere((doc, isUsed) => isUsed && doc.orphanedAt);
        const toDelete = idsWhere((doc, isUsed) => !isUsed && doc.orphanedAt && now - new Date(doc.orphanedAt).getTime() > ORPHAN_GRACE_MS);

        if (toMark.length) await media.updateMany({ _id: { $in: toMark } }, { $set: { orphanedAt: new Date(now) } });
        if (toKeep.length) await media.updateMany({ _id: { $in: toKeep } }, { $unset: { orphanedAt: '' } });
        if (toDelete.length) await media.deleteMany({ _id: { $in: toDelete } });
    } catch (error) {
        // Tidying up never blocks opening or saving notes.
        console.error('Note media sweep failed:', error);
    }
}

const isMediaId = (id) => typeof id === 'string' && ObjectId.isValid(id);

module.exports = { MEDIA_COLLECTION, removeNoteMedia, sweepNoteMedia, isMediaId };
