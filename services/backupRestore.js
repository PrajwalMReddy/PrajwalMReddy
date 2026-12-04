/**
 * Safe, resumable backup restore.
 *
 * A restore runs in steps so that no single request has to carry the whole backup
 * (Vercel caps request bodies at 4.5 MB), and all writing happens in temporary staging
 * collections so a failure never leaves live data half-written:
 *
 *   begin   → creates a staging collection for each collection being restored, with the live
 *             collection's indexes. "replace" starts it empty; "merge" starts it as a copy of
 *             the live collection.
 *   chunk   → writes a batch of documents into staging
 *   commit  → "replace" first checks every staging collection holds exactly the expected
 *             number of documents. Then each staging collection is swapped in with a single
 *             rename, which also removes it.
 *   abort   → drops staging. Live data is untouched. (If the swap had already started, it is
 *             finished instead, since the staged data was already checked.)
 *
 * No copy of the old data is kept once a restore finishes. Internal collections all start with
 * INTERNAL_PREFIX and are hidden from storage stats and left out of backups.
 */

const crypto = require('crypto');
const { BSON } = require('mongodb');
const { connectToDatabase } = require('../lib/db');

const INTERNAL_PREFIX = '__restore_';
const STATE_COLLECTION = `${INTERNAL_PREFIX}state`;
const STAGING_PREFIX = `${INTERNAL_PREFIX}staging_`;
// Undo copies kept by an earlier version of this code; removed whenever a restore starts or ends
const OLD_UNDO_PREFIX = `${INTERNAL_PREFIX}undo_`;
const STATE_ID = 'current';

const MODES = new Set(['merge', 'replace']);
const MAX_DOCS_PER_CHUNK = 5000;

class RestoreError extends Error {
    constructor(message, code, status = 400) {
        super(message);
        this.name = 'RestoreError';
        this.code = code;
        this.status = status;
    }
}

function isInternalCollection(name) {
    return typeof name === 'string' && (name.startsWith(INTERNAL_PREFIX) || name.startsWith('system.'));
}

function isRestorableCollectionName(name) {
    return typeof name === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,119}$/.test(name) && !isInternalCollection(name);
}

const stagingName = (name) => `${STAGING_PREFIX}${name}`;

async function collectionExists(db, name) {
    return (await db.listCollections({ name }, { nameOnly: true }).toArray()).length > 0;
}

async function dropInternal(db, prefix) {
    const cols = await db.listCollections({}, { nameOnly: true }).toArray();
    for (const { name } of cols) {
        if (name.startsWith(prefix)) await db.collection(name).drop();
    }
}

async function dropTemporaryCollections(db) {
    await dropInternal(db, STAGING_PREFIX);
    await dropInternal(db, OLD_UNDO_PREFIX);
}

// Index definitions other than the default _id index, in a form createIndexes accepts
async function getIndexSpecs(db, name) {
    if (!(await collectionExists(db, name))) return [];
    const indexes = await db.collection(name).indexes();
    return indexes
        .filter((idx) => idx.name !== '_id_')
        .map(({ v, ns, ...spec }) => spec);
}

function sanitizeIndexSpecs(specs) {
    if (!Array.isArray(specs)) return [];
    return specs.filter((s) => s && typeof s === 'object' && s.key && typeof s.key === 'object' && s.name !== '_id_')
        .map(({ v, ns, ...spec }) => spec);
}

async function createIndexes(db, name, specs) {
    if (specs.length > 0) await db.collection(name).createIndexes(specs);
}

function reviveDocuments(docs) {
    return docs.map((doc) => {
        if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
            throw new RestoreError('Backup contains an entry that is not a document.', 'RESTORE_BAD_DOCUMENT');
        }
        return BSON.EJSON.deserialize(doc, { relaxed: true });
    });
}

async function loadState(db) {
    return db.collection(STATE_COLLECTION).findOne({ _id: STATE_ID });
}

async function requireActiveRestore(db, restoreId) {
    const state = await loadState(db);
    if (!state || state.restoreId !== restoreId || state.status !== 'in_progress') {
        throw new RestoreError('This restore is no longer active. Start it again.', 'RESTORE_NOT_ACTIVE', 409);
    }
    return state;
}

function clearCachesAfterRestore() {
    const clearers = [
        ['./settings', 'clearSettingsCache'],
        ['./context', 'clearCache'],
        ['./news', 'clearNewsCache'],
        ['./calendar', 'clearIcsCache'],
    ];
    for (const [mod, fn] of clearers) {
        try {
            const m = require(mod);
            if (typeof m[fn] === 'function') m[fn]();
        } catch (_) {}
    }
}

/**
 * Starts a restore. collections: [{ name, count, indexes? }]
 */
async function beginRestore({ mode, collections } = {}) {
    if (!MODES.has(mode)) throw new RestoreError('Restore mode must be "merge" or "replace".', 'RESTORE_BAD_MODE');
    if (!Array.isArray(collections) || collections.length === 0) {
        throw new RestoreError('Choose at least one collection to restore.', 'RESTORE_NO_COLLECTIONS');
    }

    const seen = new Set();
    for (const col of collections) {
        if (!col || !isRestorableCollectionName(col.name)) {
            throw new RestoreError(`"${col?.name}" is not a collection that can be restored.`, 'RESTORE_BAD_COLLECTION');
        }
        if (seen.has(col.name)) throw new RestoreError(`"${col.name}" is listed twice.`, 'RESTORE_BAD_COLLECTION');
        seen.add(col.name);
        if (!Number.isInteger(col.count) || col.count < 0) {
            throw new RestoreError(`"${col.name}" has an invalid document count.`, 'RESTORE_BAD_COLLECTION');
        }
    }

    const db = await connectToDatabase();

    // A new restore replaces any unfinished one
    await dropTemporaryCollections(db);

    const restoreId = crypto.randomUUID();
    const stateCollections = {};

    for (const col of collections) {
        const existed = await collectionExists(db, col.name);
        // Use the live collection's indexes when it exists; otherwise the ones recorded in the backup
        const indexes = existed ? await getIndexSpecs(db, col.name) : sanitizeIndexSpecs(col.indexes);
        const staging = stagingName(col.name);

        if (mode === 'merge' && existed) {
            // Merge works on a copy of the live data, which is swapped in at the end
            await db.collection(col.name).aggregate([{ $match: {} }, { $out: staging }]).toArray();
        } else {
            await db.createCollection(staging);
        }
        await createIndexes(db, staging, indexes);

        stateCollections[col.name] = { expected: col.count, written: 0, failed: 0 };
    }

    await db.collection(STATE_COLLECTION).replaceOne(
        { _id: STATE_ID },
        {
            _id: STATE_ID,
            restoreId,
            mode,
            status: 'in_progress',
            collections: stateCollections,
            startedAt: new Date(),
            updatedAt: new Date(),
        },
        { upsert: true }
    );

    return { restoreId };
}

/**
 * Writes one batch of documents for one collection into its staging collection.
 */
async function writeRestoreChunk({ restoreId, name, docs } = {}) {
    if (!Array.isArray(docs)) throw new RestoreError('Chunk must contain a list of documents.', 'RESTORE_BAD_CHUNK');
    if (docs.length > MAX_DOCS_PER_CHUNK) throw new RestoreError('Chunk is too large.', 'RESTORE_BAD_CHUNK');

    const db = await connectToDatabase();
    const state = await requireActiveRestore(db, restoreId);
    if (!state.collections?.[name]) throw new RestoreError(`"${name}" is not part of this restore.`, 'RESTORE_BAD_COLLECTION');

    const revived = reviveDocuments(docs);
    if (revived.length === 0) return { written: 0, failed: 0, errors: [] };

    // Upsert by _id so a retried chunk never creates duplicates
    const ops = revived.map((doc) =>
        doc._id !== undefined && doc._id !== null
            ? { replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } }
            : { insertOne: { document: doc } }
    );

    let written = 0;
    let failed = 0;
    const errors = [];
    try {
        const res = await db.collection(stagingName(name)).bulkWrite(ops, { ordered: false });
        written = (res.upsertedCount || 0) + (res.matchedCount || 0) + (res.insertedCount || 0);
    } catch (err) {
        const writeErrors = err.writeErrors ? (Array.isArray(err.writeErrors) ? err.writeErrors : [err.writeErrors]) : null;
        if (!writeErrors) throw err;
        const res = err.result || {};
        written = (res.upsertedCount ?? res.nUpserted ?? 0) + (res.matchedCount ?? res.nMatched ?? 0) + (res.insertedCount ?? res.nInserted ?? 0);
        failed = writeErrors.length;
        for (const we of writeErrors.slice(0, 3)) errors.push(we.errmsg || we.message || String(we));
    }

    if (state.mode === 'replace' && failed > 0) {
        // A replace must be complete or not happen at all
        throw new RestoreError(
            `${failed} document(s) in "${name}" could not be written: ${errors.join('; ')}`,
            'RESTORE_WRITE_FAILED'
        );
    }

    await db.collection(STATE_COLLECTION).updateOne(
        { _id: STATE_ID, restoreId },
        {
            $inc: { [`collections.${name}.written`]: written, [`collections.${name}.failed`]: failed },
            $set: { updatedAt: new Date() },
        }
    );

    return { written, failed, errors };
}

// Swaps every staging collection in. Safe to run again after an interruption.
async function swapStagingIn(db, state) {
    for (const name of Object.keys(state.collections)) {
        if (await collectionExists(db, stagingName(name))) {
            await db.collection(stagingName(name)).rename(name, { dropTarget: true });
        }
    }
}

async function finishCommit(db, state) {
    await swapStagingIn(db, state);

    const details = {};
    for (const [name, c] of Object.entries(state.collections)) {
        details[name] = state.mode === 'replace'
            ? { status: 'replaced', count: c.expected }
            : { status: 'merged', count: c.written, failed: c.failed };
    }
    const result = {
        mode: state.mode,
        collectionsRestored: Object.keys(details).length,
        totalDocumentsRestored: Object.values(details).reduce((sum, d) => sum + d.count, 0),
        totalFailed: Object.values(details).reduce((sum, d) => sum + (d.failed || 0), 0),
        details,
    };
    await db.collection(STATE_COLLECTION).updateOne(
        { _id: STATE_ID, restoreId: state.restoreId },
        { $set: { status: 'committed', committedAt: new Date(), updatedAt: new Date(), result } }
    );
    await dropInternal(db, OLD_UNDO_PREFIX);
    clearCachesAfterRestore();
    return result;
}

/**
 * Finishes a restore. Nothing live changes until every staging collection has been checked.
 */
async function commitRestore({ restoreId } = {}) {
    const db = await connectToDatabase();
    const state = await loadState(db);
    if (!state || state.restoreId !== restoreId || !['in_progress', 'committing', 'committed'].includes(state.status)) {
        throw new RestoreError('This restore is no longer active. Start it again.', 'RESTORE_NOT_ACTIVE', 409);
    }
    // A repeated commit (for example a retry after a dropped connection) returns the same answer
    if (state.status === 'committed' && state.result) return state.result;

    if (state.status === 'in_progress') {
        if (state.mode === 'replace') {
            for (const [name, c] of Object.entries(state.collections)) {
                const actual = await db.collection(stagingName(name)).countDocuments();
                if (actual !== c.expected) {
                    throw new RestoreError(
                        `"${name}" received ${actual} of ${c.expected} documents. Nothing was changed.`,
                        'RESTORE_COUNT_MISMATCH'
                    );
                }
            }
        }
        // Mark the swap as started so an interrupted commit is finished, not abandoned
        await db.collection(STATE_COLLECTION).updateOne(
            { _id: STATE_ID, restoreId },
            { $set: { status: 'committing', updatedAt: new Date() } }
        );
    }

    return finishCommit(db, state);
}

/**
 * Cancels an unfinished restore. Live data stays as it was before the restore began.
 */
async function abortRestore({ restoreId } = {}) {
    const db = await connectToDatabase();
    const state = await loadState(db);
    if (!state || state.restoreId !== restoreId) return { aborted: false };

    if (state.status === 'committing') {
        // The staged data was already checked and some of it may be live: finish rather than
        // leave a mix of old and new collections
        await finishCommit(db, state);
        return { aborted: false, committed: true };
    }
    if (state.status !== 'in_progress') return { aborted: false };

    await dropTemporaryCollections(db);
    await db.collection(STATE_COLLECTION).updateOne(
        { _id: STATE_ID, restoreId },
        { $set: { status: 'aborted', updatedAt: new Date() } }
    );
    return { aborted: true };
}

/**
 * Restores a whole backup in one call (used by the single-request endpoint and scripts).
 * The backup must already be in the current format.
 */
async function restoreCollectionsMap({ collectionsMap, mode, names, indexes = {} }) {
    const collections = names.map((name) => ({ name, count: collectionsMap[name].length, indexes: indexes[name] }));
    const { restoreId } = await beginRestore({ mode, collections });
    try {
        for (const name of names) {
            const docs = collectionsMap[name];
            for (let i = 0; i < docs.length; i += 1000) {
                await writeRestoreChunk({ restoreId, name, docs: docs.slice(i, i + 1000) });
            }
        }
        return await commitRestore({ restoreId });
    } catch (err) {
        await abortRestore({ restoreId }).catch(() => {});
        throw err;
    }
}

module.exports = {
    INTERNAL_PREFIX,
    RestoreError,
    isInternalCollection,
    isRestorableCollectionName,
    beginRestore,
    writeRestoreChunk,
    commitRestore,
    abortRestore,
    restoreCollectionsMap,
};
