/**
 * Recordings for the notes' voice memo widget live in their own collection, so the notes list
 * stays small. A widget keeps only the recording's id (block.mediaId).
 *
 * A recording no note uses any more is marked, and removed a day later. The wait lets an undo
 * bring a removed widget back with its sound.
 */
const { ObjectId } = require('mongodb');

const MEDIA_COLLECTION = 'note_media';
const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;

async function sweepNoteMedia(db, noteId) {
    if (!noteId) return;
    try {
        const media = db.collection(MEDIA_COLLECTION);
        const owned = await media
            .find({ noteId: String(noteId) }, { projection: { _id: 1, orphanedAt: 1 } })
            .toArray();
        if (!owned.length) return;

        const ids = owned.map((doc) => doc._id.toString());
        // A copied note may point at the same recording, so look across every note.
        const users = await db
            .collection('notes')
            .find({ 'blocks.mediaId': { $in: ids } }, { projection: { 'blocks.mediaId': 1 } })
            .toArray();
        const used = new Set(
            users.flatMap((note) => (note.blocks || []).map((block) => block && block.mediaId).filter(Boolean))
        );

        const now = Date.now();
        const toMark = [];
        const toKeep = [];
        const toDelete = [];
        owned.forEach((doc) => {
            const id = doc._id.toString();
            if (used.has(id)) {
                if (doc.orphanedAt) toKeep.push(doc._id);
            } else if (!doc.orphanedAt) {
                toMark.push(doc._id);
            } else if (now - new Date(doc.orphanedAt).getTime() > ORPHAN_GRACE_MS) {
                toDelete.push(doc._id);
            }
        });

        if (toMark.length) await media.updateMany({ _id: { $in: toMark } }, { $set: { orphanedAt: new Date(now) } });
        if (toKeep.length) await media.updateMany({ _id: { $in: toKeep } }, { $unset: { orphanedAt: '' } });
        if (toDelete.length) await media.deleteMany({ _id: { $in: toDelete } });
    } catch (error) {
        // Tidying up never blocks saving the note.
        console.error('Note media sweep failed:', error);
    }
}

const isMediaId = (id) => typeof id === 'string' && ObjectId.isValid(id);

module.exports = { MEDIA_COLLECTION, sweepNoteMedia, isMediaId };
