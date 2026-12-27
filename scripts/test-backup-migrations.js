/**
 * Checks that every backup shape the site has ever produced upgrades to the current
 * format. Run: node scripts/test-backup-migrations.js
 * Add a case here whenever you add a migration in services/backupMigrations.js.
 */
const assert = require('assert');
const {
    BACKUP_FORMAT_VERSION,
    MIGRATIONS,
    getBackupVersion,
    migrateBackup,
} = require('../services/backupMigrations');

let passed = 0;
function test(name, fn) {
    try {
        fn();
        passed++;
        console.log(`  ok  ${name}`);
    } catch (err) {
        console.error(`  FAIL ${name}\n${err.stack}`);
        process.exitCode = 1;
    }
}

const settings = { calendar: { url: 'x' }, news: {}, weather: { city: 'y' }, updatedAt: '2025-01-01T00:00:00.000Z' };
const todo = { _id: { $oid: '65a000000000000000000001' }, title: 'Task', createdAt: { $date: '2025-01-01T00:00:00Z' } };

test('every version below the current one has a migration', () => {
    for (let v = 1; v < BACKUP_FORMAT_VERSION; v++) {
        assert.strictEqual(typeof MIGRATIONS[v], 'function', `missing MIGRATIONS[${v}]`);
    }
});

test('backup without a version counts as version 1', () => {
    assert.strictEqual(getBackupVersion({ collections: {} }), 1);
    assert.strictEqual(getBackupVersion({ manifest: {} }), 1);
});

test('v1 { manifest, settings, collections } upgrades', () => {
    const v1 = {
        manifest: { version: 1, exportedAt: '2025-01-01T00:00:00.000Z', database: 'db' },
        settings,
        collections: { todos: [todo] },
    };
    const before = JSON.stringify(v1);
    const { backup, fromVersion, toVersion, steps } = migrateBackup(v1);
    assert.strictEqual(fromVersion, 1);
    assert.strictEqual(toVersion, BACKUP_FORMAT_VERSION);
    assert.strictEqual(steps.length, BACKUP_FORMAT_VERSION - 1);
    assert.strictEqual(backup.manifest.version, BACKUP_FORMAT_VERSION);
    assert.strictEqual(backup.manifest.exportedAt, '2025-01-01T00:00:00.000Z');
    assert.deepStrictEqual(backup.collections.todos, [todo]);
    assert.strictEqual(backup.collections.dashboard_settings[0]._id, 'data_sources');
    assert.deepStrictEqual(backup.collections.dashboard_settings[0].weather, { city: 'y' });
    assert.strictEqual(JSON.stringify(v1), before, 'input must not be changed');
});

test('v1 bare collection map upgrades', () => {
    const { backup } = migrateBackup({ todos: [todo], settings: [{ _id: 'data_sources', news: {} }] });
    assert.deepStrictEqual(backup.collections.todos, [todo]);
    assert.strictEqual(backup.collections.dashboard_settings[0]._id, 'data_sources');
    assert.strictEqual(backup.collections.settings, undefined, 'old "settings" collection is renamed');
});

test('v1 keeps an existing dashboard_settings over top-level settings', () => {
    const stored = [{ _id: 'data_sources', news: { feeds: ['a'] } }];
    const { backup } = migrateBackup({ manifest: { version: 1 }, settings, collections: { dashboard_settings: stored } });
    assert.deepStrictEqual(backup.collections.dashboard_settings, stored);
});

test('v1 drops retired collections', () => {
    const { backup } = migrateBackup({ collections: { cms_lexicon: [{}], cms_markdown: [{}], todos: [] } });
    assert.deepStrictEqual(Object.keys(backup.collections).sort(), ['todos']);
});

test('v1 unifies old two-list photography', () => {
    const { backup } = migrateBackup({
        collections: {
            cms_photography: [{
                _id: 'current',
                data: {
                    en: [{ filename: 'a.jpg', title: 'Hill', date: 'May', location: { place: 'Ooty', lat: 1, lng: 2 } }],
                    kn: [{ filename: 'a.jpg', title: 'ಬೆಟ್ಟ', date: 'ಮೇ', location: { place: 'ಊಟಿ' } }],
                },
            }],
        },
    });
    const [photo] = backup.collections.cms_photography[0].data;
    assert.strictEqual(photo.id, 'a');
    assert.deepStrictEqual(photo.title, { en: 'Hill', kn: 'ಬೆಟ್ಟ' });
    assert.deepStrictEqual(photo.location, { place: { en: 'Ooty', kn: 'ಊಟಿ' }, lat: 1, lng: 2 });
});

test('v1 leaves current photography alone', () => {
    const data = [{ id: 'a', filename: 'a.jpg', title: { en: 'Hill', kn: 'ಬೆಟ್ಟ' } }];
    const { backup } = migrateBackup({ collections: { cms_photography: [{ _id: 'current', data }] } });
    assert.deepStrictEqual(backup.collections.cms_photography[0].data, data);
});

test('v1 renames the old budgetPlans collection', () => {
    const plan = { _id: { $oid: '65a000000000000000000002' }, ayanaNumber: 1 };
    const { backup } = migrateBackup({ collections: { budgetPlans: [plan] } });
    assert.deepStrictEqual(backup.collections.budget_plans, [plan]);
    assert.strictEqual(backup.collections.budgetPlans, undefined);
});

test('v2 backups lose the removed assistant collections', () => {
    const v2 = { manifest: { version: 2, format: 'ejson' }, collections: { todos: [todo], assistant_digests: [{}], assistant_alerts: [{}], assistant_confirmations: [{}] } };
    const { backup, steps } = migrateBackup(v2);
    assert.deepStrictEqual(steps, ['2→3', '3→4', '4→5', '5→6', '6→7', '7→8']);
    assert.deepStrictEqual(Object.keys(backup.collections), ['todos']);
    assert.strictEqual(v2.collections.assistant_digests.length, 1, 'input must not be changed');
});

test('v3 Collections items get the page date', () => {
    const doc = {
        _id: 'current',
        updatedAt: '2026-12-01',
        sections: [{ id: 'reading', items: [{ id: 'a', text: { en: 'A' } }, { id: 'b', text: { en: 'B' }, date: '2026-11-02' }] }],
    };
    const v3 = { manifest: { version: 3, format: 'ejson' }, collections: { cms_now: [doc] } };
    const { backup, steps } = migrateBackup(v3);
    assert.deepStrictEqual(steps, ['3→4', '4→5', '5→6', '6→7', '7→8']);
    const items = backup.collections.cms_now[0].sections[0].items;
    assert.strictEqual(items[0].date, '2026-12-01');
    assert.strictEqual(items[1].date, '2026-11-02');
    assert.strictEqual(doc.sections[0].items[0].date, undefined, 'input must not be changed');
});

test('v4 Collections items become current picks (past: false)', () => {
    const doc = {
        _id: 'current',
        data: { sections: [{ id: 'reading', items: [{ id: 'a', date: '2026-12-01' }, { id: 'b', date: '2026-11-02', past: true }] }] },
    };
    const v4 = { manifest: { version: 4, format: 'ejson' }, collections: { cms_now: [doc] } };
    const { backup, steps } = migrateBackup(v4);
    assert.deepStrictEqual(steps, ['4→5', '5→6', '6→7', '7→8']);
    const items = backup.collections.cms_now[0].data.sections[0].items;
    assert.strictEqual(items[0].past, false);
    assert.strictEqual(items[1].past, true, 'an existing flag is kept');
    assert.strictEqual(doc.data.sections[0].items[0].past, undefined, 'input must not be changed');
});

test('v5 habit widgets keep their days in one map', () => {
    const habit = {
        id: 'h',
        type: 'habit',
        label: 'Run',
        habitMonth: '2026-12',
        habitCompletions: { '2026-12-01': true, '2026-12-02': false, '2026-12-03': true },
        habitNotes: { '2026-12-02': 'rest', '2026-12-03': '5 km', '2026-12-04': '  ' },
    };
    const note = { _id: 'n1', title: 'Habits', blocks: [habit, { id: 't', type: 'text', text: 'x' }] };
    const v5 = { manifest: { version: 5, format: 'ejson' }, collections: { notes: [note, { _id: 'n2', title: 'Plain', blocks: null }] } };
    const { backup, steps } = migrateBackup(v5);
    assert.deepStrictEqual(steps, ['5→6', '6→7', '7→8']);
    const [migrated, text] = backup.collections.notes[0].blocks;
    assert.deepStrictEqual(migrated.habitDays, {
        '2026-12-01': { done: true },
        '2026-12-02': { note: 'rest' },
        '2026-12-03': { done: true, note: '5 km' },
    });
    assert.strictEqual('habitCompletions' in migrated, false);
    assert.strictEqual('habitNotes' in migrated, false);
    assert.strictEqual(migrated.habitMonth, '2026-12', 'other fields are kept');
    assert.strictEqual(text, note.blocks[1], 'other widgets are untouched');
    assert.strictEqual(backup.collections.notes[1].blocks, null);
    assert.ok(habit.habitCompletions && !habit.habitDays, 'input must not be changed');
});

test('screen time: v6 categories are kept, v7 tags become names', () => {
    const upgrade = (version, doc) => migrateBackup({ manifest: { version }, collections: { screen_time_settings: [doc] } })
        .backup.collections.screen_time_settings[0];
    const old = { _id: 'settings', categories: [{ id: 'a1', name: 'Social', color: 3 }], items: [{ key: 'site:x.com', category: 'a1', limit: 30 }] };
    assert.deepStrictEqual(upgrade(6, old), old);
    const tagged = { _id: 'settings', tags: [{ id: 'a1', name: 'Social', color: 3 }], items: [{ key: 'site:x.com', tags: ['a1', 'gone'], limit: 30 }] };
    assert.deepStrictEqual(upgrade(7, tagged), { _id: 'settings', categories: [], items: [{ key: 'site:x.com', tags: ['Social'], limit: 30 }] });
    assert.ok(tagged.tags, 'input must not be changed');
});

test('current-version backup passes through unchanged', () => {
    const current = { manifest: { version: BACKUP_FORMAT_VERSION }, settings: null, collections: { todos: [todo] } };
    const { backup, steps } = migrateBackup(current);
    assert.deepStrictEqual(steps, []);
    assert.strictEqual(backup, current);
});

test('newer backup is refused', () => {
    assert.throws(
        () => migrateBackup({ manifest: { version: BACKUP_FORMAT_VERSION + 1 }, collections: {} }),
        (err) => err.name === 'BackupVersionError' && err.code === 'BACKUP_VERSION_TOO_NEW'
    );
});

test('unreadable version is refused', () => {
    assert.throws(
        () => migrateBackup({ manifest: { version: 'abc' }, collections: {} }),
        (err) => err.code === 'BACKUP_VERSION_INVALID'
    );
});

console.log(`\n${passed} passed${process.exitCode ? ', some failed' : ''}`);
