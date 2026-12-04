/**
 * End-to-end check of backup and restore against a throwaway database.
 * Run: node scripts/test-backup-restore.js
 *
 * Needs MONGODB_URI (read from .env). Always uses the database named in TEST_DB below and
 * drops it afterwards; it never touches the site's own database.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const TEST_DB = 'backup_selftest_tmp';
process.env.MONGODB_DB = TEST_DB;

const assert = require('assert');
const { ObjectId } = require('mongodb');
const { connectToDatabase } = require('../lib/db');
const dm = require('../services/databaseManager');
const restore = require('../services/backupRestore');

let passed = 0;
async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log(`  ok  ${name}`);
    } catch (err) {
        console.error(`  FAIL ${name}\n${err.stack}`);
        process.exitCode = 1;
    }
}

const todoId = new ObjectId();
const created = new Date('2026-01-02T03:04:05.678Z');

async function seed(db) {
    await db.dropDatabase();
    await db.collection('todos').insertMany([
        { _id: todoId, title: 'Original', createdAt: created, count: 3 },
        { title: 'Second', createdAt: created },
    ]);
    await db.collection('expenses').createIndex({ serialNumber: 1 }, { unique: true, name: 'serialNumber_unique' });
    await db.collection('expenses').insertMany([{ serialNumber: 1, amount: 10 }, { serialNumber: 2, amount: 20 }]);
    await db.collection('cms_photography').insertOne({ _id: 'current', data: [{ id: 'a', filename: 'a.jpg' }] });
    await db.collection('oauth_tokens').insertOne({ token: 'secret' });
    // Enough documents to need several pages
    await db.collection('bulk').insertMany(Array.from({ length: 4500 }, (_, i) => ({ i })));
}

async function snapshot(db, name) {
    return db.collection(name).find({}).sort({ _id: 1 }).toArray();
}

(async () => {
    const db = await connectToDatabase();
    assert.strictEqual(db.databaseName, TEST_DB, 'refusing to run against a non-test database');

    try {
        await seed(db);
        let backup;

        await test('backup leaves out sign-in tokens by default and pages through big collections', async () => {
            backup = await dm.createDatabaseBackup();
            assert.strictEqual(backup.collections.oauth_tokens, undefined);
            assert.strictEqual(backup.collections.bulk.length, 4500);
            assert.strictEqual(new Set(backup.collections.bulk.map((d) => d.i)).size, 4500, 'no repeats or gaps');
            assert.ok(backup.collections.dashboard_settings.length >= 1, 'settings always included');
            assert.deepStrictEqual(backup.manifest.indexes.expenses.map((i) => i.name), ['serialNumber_unique']);
            const withTokens = await dm.createDatabaseBackup({ includeSensitive: true });
            assert.strictEqual(withTokens.collections.oauth_tokens.length, 1);
        });

        await test('replace restores exact data, types and indexes', async () => {
            await db.collection('todos').updateOne({ _id: todoId }, { $set: { title: 'Changed' } });
            await db.collection('todos').insertOne({ title: 'Added after backup' });
            await db.collection('expenses').deleteMany({});
            const res = await dm.restoreDatabaseBackup({ backup, mode: 'replace', selectedCollections: ['todos', 'expenses'] });
            assert.strictEqual(res.totalDocumentsRestored, 4);
            const todos = await snapshot(db, 'todos');
            assert.strictEqual(todos.length, 2);
            const original = todos.find((t) => t._id.equals(todoId));
            assert.ok(original._id instanceof ObjectId);
            assert.ok(original.createdAt instanceof Date);
            assert.strictEqual(original.createdAt.getTime(), created.getTime());
            assert.strictEqual(original.title, 'Original');
            const idx = (await db.collection('expenses').indexes()).map((i) => i.name);
            assert.ok(idx.includes('serialNumber_unique'), 'unique index kept');
        });

        await test('no copy of the old data is kept after a restore', async () => {
            const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name);
            assert.deepStrictEqual(names.filter((n) => n.startsWith('__restore_') && n !== '__restore_state'), []);
        });

        await test('leftover undo copies from the earlier version are cleaned up', async () => {
            await db.collection('__restore_undo_todos').insertOne({ old: true });
            await dm.restoreDatabaseBackup({ backup, mode: 'merge', selectedCollections: ['todos'] });
            assert.strictEqual((await db.listCollections({ name: '__restore_undo_todos' }).toArray()).length, 0);
        });

        await test('a replace that cannot be written changes nothing', async () => {
            const before = await snapshot(db, 'todos');
            const { restoreId } = await restore.beginRestore({ mode: 'replace', collections: [{ name: 'expenses', count: 2 }, { name: 'todos', count: 1 }] });
            await restore.writeRestoreChunk({ restoreId, name: 'todos', docs: [{ title: 'Would replace everything' }] });
            await assert.rejects(
                restore.writeRestoreChunk({ restoreId, name: 'expenses', docs: [{ serialNumber: 5 }, { serialNumber: 5 }] }),
                (err) => err.code === 'RESTORE_WRITE_FAILED'
            );
            await restore.abortRestore({ restoreId });
            assert.deepStrictEqual(await snapshot(db, 'todos'), before);
        });

        await test('missing documents stop the commit and nothing changes', async () => {
            const before = await snapshot(db, 'todos');
            const { restoreId } = await restore.beginRestore({ mode: 'replace', collections: [{ name: 'todos', count: 5 }] });
            await restore.writeRestoreChunk({ restoreId, name: 'todos', docs: [{ title: 'Only one' }] });
            await assert.rejects(restore.commitRestore({ restoreId }), (err) => err.code === 'RESTORE_COUNT_MISMATCH');
            await restore.abortRestore({ restoreId });
            assert.deepStrictEqual(await snapshot(db, 'todos'), before);
        });

        await test('retried chunks do not duplicate and a repeated commit gives the same answer', async () => {
            const docs = backup.collections.todos;
            const { restoreId } = await restore.beginRestore({ mode: 'replace', collections: [{ name: 'todos', count: docs.length }] });
            await restore.writeRestoreChunk({ restoreId, name: 'todos', docs });
            await restore.writeRestoreChunk({ restoreId, name: 'todos', docs });
            const first = await restore.commitRestore({ restoreId });
            const second = await restore.commitRestore({ restoreId });
            assert.deepStrictEqual(second, first);
            assert.strictEqual(await db.collection('todos').countDocuments(), 2);
        });

        await test('merge reports clashes, keeps the rest, and keeps indexes', async () => {
            await db.collection('expenses').deleteMany({});
            await db.collection('expenses').insertOne({ serialNumber: 1, amount: 999 });
            await db.collection('expenses').insertOne({ serialNumber: 7, amount: 70 });
            const res = await dm.restoreDatabaseBackup({ backup, mode: 'merge', selectedCollections: ['expenses'] });
            assert.strictEqual(res.totalFailed, 1, 'serialNumber 1 clashes with a different document');
            assert.strictEqual(await db.collection('expenses').countDocuments(), 3, 'existing 2 plus serialNumber 2');
            assert.ok((await db.collection('expenses').indexes()).some((i) => i.name === 'serialNumber_unique'));
        });

        await test('a cancelled merge leaves live data untouched', async () => {
            const before = await snapshot(db, 'todos');
            const { restoreId } = await restore.beginRestore({ mode: 'merge', collections: [{ name: 'todos', count: 1 }] });
            await restore.writeRestoreChunk({ restoreId, name: 'todos', docs: [{ _id: { $oid: todoId.toHexString() }, title: 'Merged' }] });
            assert.deepStrictEqual(await snapshot(db, 'todos'), before, 'nothing live changes before commit');
            await restore.abortRestore({ restoreId });
            assert.deepStrictEqual(await snapshot(db, 'todos'), before);
        });

        await test('merge into an existing collection keeps documents not in the backup', async () => {
            await db.collection('todos').insertOne({ title: 'Only in live' });
            await dm.restoreDatabaseBackup({ backup, mode: 'merge', selectedCollections: ['todos'] });
            assert.ok(await db.collection('todos').findOne({ title: 'Only in live' }));
            assert.strictEqual((await db.collection('todos').findOne({ _id: todoId })).title, 'Original');
        });

        await test('an interrupted swap is finished, not left half-done', async () => {
            const docs = backup.collections.todos;
            const { restoreId } = await restore.beginRestore({ mode: 'replace', collections: [{ name: 'todos', count: docs.length }] });
            await restore.writeRestoreChunk({ restoreId, name: 'todos', docs });
            await db.collection('__restore_state').updateOne({ _id: 'current' }, { $set: { status: 'committing' } });
            const res = await restore.abortRestore({ restoreId });
            assert.strictEqual(res.committed, true);
            assert.strictEqual(await db.collection('todos').countDocuments(), docs.length);
        });

        await test('restoring a collection that did not exist creates it with the backup indexes', async () => {
            await dm.restoreDatabaseBackup({
                backup: { manifest: { version: 2, indexes: { brand_new: [{ key: { x: 1 }, name: 'x_1', unique: true }] } }, collections: { brand_new: [{ x: 1 }] } },
                mode: 'replace',
            });
            assert.strictEqual(await db.collection('brand_new').countDocuments(), 1);
            assert.ok((await db.collection('brand_new').indexes()).some((i) => i.name === 'x_1'));
        });

        await test('old unversioned backups restore through the upgrade', async () => {
            const res = await dm.restoreDatabaseBackup({
                backup: { todos: [{ _id: todoId.toHexString(), title: 'From plain JSON' }], cms_lexicon: [{}] },
                mode: 'merge',
            });
            assert.strictEqual(res.backupVersion, 1);
            const doc = await db.collection('todos').findOne({ _id: todoId });
            assert.strictEqual(doc.title, 'From plain JSON', 'hex string id became an ObjectId');
            assert.strictEqual((await db.listCollections({ name: 'cms_lexicon' }).toArray()).length, 0);
        });

        await test('internal restore collections never show up in stats or backups', async () => {
            const stats = await dm.getDatabaseStats();
            assert.ok(!stats.collections.some((c) => c.name.startsWith('__restore_')));
            const b = await dm.createDatabaseBackup({ includeSensitive: true });
            assert.ok(!Object.keys(b.collections).some((n) => n.startsWith('__restore_')));
            await assert.rejects(
                restore.beginRestore({ mode: 'replace', collections: [{ name: '__restore_state', count: 0 }] }),
                (err) => err.code === 'RESTORE_BAD_COLLECTION'
            );
        });
    } finally {
        await db.dropDatabase();
        await global.__mongoState.cachedClient?.close();
    }

    console.log(`\n${passed} passed${process.exitCode ? ', some failed' : ''}`);
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
