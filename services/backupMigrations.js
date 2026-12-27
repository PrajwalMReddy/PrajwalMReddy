/**
 * Backup format versions and the steps that upgrade an older backup to the current one.
 *
 * Every backup carries manifest.version. On restore, the backup is upgraded one version
 * at a time (1 → 2 → 3 ...) before anything is written to the database, so an old
 * backup always lands in the shape the current code expects.
 *
 * When you change the shape of stored data (rename a field, restructure a document,
 * drop or rename a collection):
 *   1. Bump BACKUP_FORMAT_VERSION.
 *   2. Add MIGRATIONS[oldVersion]: a function that takes a backup at oldVersion and
 *      returns it at oldVersion + 1. Do not mutate the input.
 *   3. Run `node scripts/test-backup-migrations.js`.
 *
 * Migrations work on the backup's JSON (relaxed Extended JSON), before documents are
 * turned back into MongoDB types. This file runs both on the server and in the admin
 * page (which upgrades a backup before sending it), so keep it free of Node-only APIs.
 */

const { cleanSettings: cleanScreenTimeSettings } = require('../lib/screenTime');
const { isLegacyPhotographyData, unifyLegacyPhotographyData } = require('../lib/photographyFormat');

const BACKUP_FORMAT_VERSION = 8;

// Collections that no longer exist. Restoring them would bring back dead data.
const RETIRED_COLLECTIONS = [
    'cms_lexicon',
    'cms_markdown',
    // The AI assistant (chat, morning digests, alerts) was removed in December 2026
    'assistant_alerts',
    'assistant_confirmations',
    'assistant_digests',
];

// Collections whose _id is a chosen string, not an ObjectId
const STRING_ID_COLLECTIONS = new Set([
    'dashboard_settings',
    'cms_about',
    'cms_blog',
    'cms_experiences',
    'cms_home',
    'cms_konami',
    'cms_now',
    'cms_photography',
    'cms_projects',
    'cms_quotes',
    'cms_research',
    'file_chunks',
    'file_words',
]);

class BackupVersionError extends Error {
    constructor(message, code) {
        super(message);
        this.name = 'BackupVersionError';
        this.code = code;
    }
}

function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
}

/**
 * Version 1 → 2.
 * Version 1 covers every backup made before versioning existed, in any of its shapes:
 * { manifest, settings, collections }, { collections }, or a bare map of collections.
 * Version 2 is always { manifest, settings, collections } with:
 * - settings stored as the dashboard_settings collection
 * - retired collections removed
 * - photography as one list with both languages per photo
 */
function migrateV1ToV2(backup) {
    const source = cloneJson(backup);
    const rawCollections = source.collections && typeof source.collections === 'object' && !Array.isArray(source.collections)
        ? source.collections
        : source;

    const collections = {};
    for (const [name, docs] of Object.entries(rawCollections)) {
        if (Array.isArray(docs)) collections[name] = docs;
    }

    // Very old backups kept settings in a collection called "settings"
    if (!collections.dashboard_settings && Array.isArray(collections.settings)) {
        collections.dashboard_settings = collections.settings;
    }
    delete collections.settings;

    if (!collections.dashboard_settings && source.settings && typeof source.settings === 'object' && !Array.isArray(source.settings)) {
        collections.dashboard_settings = [
            {
                _id: 'data_sources',
                calendar: source.settings.calendar || {},
                news: source.settings.news || {},
                weather: source.settings.weather || {},
                updatedAt: source.settings.updatedAt || new Date().toISOString(),
            },
        ];
    }

    for (const name of RETIRED_COLLECTIONS) delete collections[name];

    // Ayana plans were once stored as "budgetPlans"
    if (Array.isArray(collections.budgetPlans)) {
        if (!collections.budget_plans) collections.budget_plans = collections.budgetPlans;
        delete collections.budgetPlans;
    }

    // Plain-JSON backups (not Extended JSON) wrote ObjectIds as 24-character hex strings
    const isExtendedJson = source.manifest && source.manifest.format === 'ejson';
    if (!isExtendedJson) {
        for (const [name, docs] of Object.entries(collections)) {
            if (STRING_ID_COLLECTIONS.has(name) || name.startsWith('cms_')) continue;
            collections[name] = docs.map((doc) =>
                doc && typeof doc._id === 'string' && /^[0-9a-fA-F]{24}$/.test(doc._id)
                    ? { ...doc, _id: { $oid: doc._id } }
                    : doc
            );
        }
    }

    if (Array.isArray(collections.cms_photography)) {
        collections.cms_photography = collections.cms_photography.map((doc) =>
            doc && isLegacyPhotographyData(doc.data) ? { ...doc, data: unifyLegacyPhotographyData(doc.data) } : doc
        );
    }

    const oldManifest = source.manifest && typeof source.manifest === 'object' ? source.manifest : {};
    return {
        manifest: { ...oldManifest, format: 'ejson', version: 2 },
        settings: source.settings && !Array.isArray(source.settings) ? source.settings : null,
        collections,
    };
}

/**
 * Version 2 → 3: the AI assistant was removed, so its collections are dropped.
 */
function migrateV2ToV3(backup) {
    const collections = { ...(backup.collections || {}) };
    for (const name of RETIRED_COLLECTIONS) delete collections[name];
    return { ...backup, manifest: { ...(backup.manifest || {}), version: 3 }, collections };
}

/**
 * Version 3 → 4: every item on the Collections page (cms_now) has a date, shown on the page
 * and used by its timeline view. Items from before that take the page's updatedAt.
 */
function migrateV3ToV4(backup) {
    const collections = { ...(backup.collections || {}) };
    if (Array.isArray(collections.cms_now)) {
        collections.cms_now = collections.cms_now.map((doc) => {
            if (!doc || !Array.isArray(doc.sections)) return doc;
            const fallback = typeof doc.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(doc.updatedAt)
                ? doc.updatedAt.slice(0, 10)
                : null;
            return {
                ...doc,
                sections: doc.sections.map((section) => ({
                    ...section,
                    items: Array.isArray(section?.items)
                        ? section.items.map((item) => (item && !item.date && fallback ? { ...item, date: fallback } : item))
                        : section?.items,
                })),
            };
        });
    }
    return { ...backup, manifest: { ...(backup.manifest || {}), version: 4 }, collections };
}

/**
 * Version 4 → 5: every Collections item (cms_now) has a past flag. Past items move from
 * /collections/now to /collections/archive; everything already saved is a current pick.
 * The page lives under the document's data, but bare { sections } documents are handled too.
 */
function migrateV4ToV5(backup) {
    const markItems = (page) => {
        if (!page || !Array.isArray(page.sections)) return page;
        return {
            ...page,
            sections: page.sections.map((section) => (Array.isArray(section?.items)
                ? { ...section, items: section.items.map((item) => (item && typeof item.past !== 'boolean' ? { ...item, past: false } : item)) }
                : section)),
        };
    };
    const collections = { ...(backup.collections || {}) };
    if (Array.isArray(collections.cms_now)) {
        collections.cms_now = collections.cms_now.map((doc) => {
            if (!doc || typeof doc !== 'object') return doc;
            const next = markItems(doc);
            return next.data && typeof next.data === 'object' ? { ...next, data: markItems(next.data) } : next;
        });
    }
    return { ...backup, manifest: { ...(backup.manifest || {}), version: 5 }, collections };
}

// Version 6 keeps a habit widget's days in one map, habitDays: { 'YYYY-MM-DD': { done?, note? } },
// in place of habitCompletions ({ day: true }) and habitNotes ({ day: text }). A day is kept only
// while it is ticked or has a note.
function migrateV5ToV6(backup) {
    const DAY = /^\d{4}-\d{2}-\d{2}$/;
    const unifyHabit = (block) => {
        if (!block || block.type !== 'habit' || (!('habitCompletions' in block) && !('habitNotes' in block))) return block;
        const days = {};
        Object.entries(block.habitCompletions || {}).forEach(([key, done]) => {
            if (done && DAY.test(key)) days[key] = { done: true };
        });
        Object.entries(block.habitNotes || {}).forEach(([key, note]) => {
            if (DAY.test(key) && String(note ?? '').trim()) days[key] = { ...days[key], note: String(note) };
        });
        Object.entries(block.habitDays || {}).forEach(([key, day]) => {
            if (DAY.test(key) && day && (day.done || String(day.note ?? '').trim())) days[key] = day;
        });
        const { habitCompletions, habitNotes, ...rest } = block;
        const sorted = {};
        Object.keys(days).sort().forEach((key) => {
            sorted[key] = days[key];
        });
        return { ...rest, habitDays: sorted };
    };
    const collections = { ...(backup.collections || {}) };
    if (Array.isArray(collections.notes)) {
        collections.notes = collections.notes.map((note) => (note && Array.isArray(note.blocks)
            ? { ...note, blocks: note.blocks.map(unifyHabit) }
            : note));
    }
    return { ...backup, manifest: { ...(backup.manifest || {}), version: 6 }, collections };
}

/** Version 6 → 7: nothing to change. In version 7, for a short time, screen time had tags in place of categories. */
function migrateV6ToV7(backup) {
    return { ...backup, manifest: { ...(backup.manifest || {}), version: 7 } };
}

/** Version 7 → 8: the tags of an app or website in screen time are kept as names, beside its category. */
function migrateV7ToV8(backup) {
    const collections = { ...(backup.collections || {}) };
    if (Array.isArray(collections.screen_time_settings)) {
        collections.screen_time_settings = collections.screen_time_settings.map((doc) => {
            if (!doc || !Array.isArray(doc.tags)) return doc;
            const { tags, ...rest } = doc;
            return { ...rest, ...cleanScreenTimeSettings(doc) };
        });
    }
    return { ...backup, manifest: { ...(backup.manifest || {}), version: 8 }, collections };
}

// MIGRATIONS[n] upgrades a backup from version n to version n + 1
const MIGRATIONS = {
    1: migrateV1ToV2,
    2: migrateV2ToV3,
    3: migrateV3ToV4,
    4: migrateV4ToV5,
    5: migrateV5ToV6,
    6: migrateV6ToV7,
    7: migrateV7ToV8,
};

/**
 * The format version a backup says it is. Backups made before versioning have no
 * manifest (or no version in it) and count as version 1.
 */
function getBackupVersion(backup) {
    const raw = backup?.manifest?.version;
    if (raw === undefined || raw === null) return 1;
    const version = Number(raw);
    if (!Number.isInteger(version) || version < 1) {
        throw new BackupVersionError(`Backup has an unreadable format version: ${JSON.stringify(raw)}.`, 'BACKUP_VERSION_INVALID');
    }
    return version;
}

/**
 * Upgrades a backup to BACKUP_FORMAT_VERSION. Returns the upgraded backup and which
 * versions it went through. Throws BackupVersionError if the backup is newer than
 * this code understands.
 */
function migrateBackup(backup) {
    if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
        throw new Error('Invalid backup payload: expected a JSON object.');
    }

    const fromVersion = getBackupVersion(backup);
    if (fromVersion > BACKUP_FORMAT_VERSION) {
        throw new BackupVersionError(
            `This backup uses format version ${fromVersion}, made by a newer version of the site. This site reads up to version ${BACKUP_FORMAT_VERSION}.`,
            'BACKUP_VERSION_TOO_NEW'
        );
    }

    let current = backup;
    const steps = [];
    for (let version = fromVersion; version < BACKUP_FORMAT_VERSION; version++) {
        const step = MIGRATIONS[version];
        if (typeof step !== 'function') {
            throw new BackupVersionError(`No migration from backup format version ${version} to ${version + 1}.`, 'BACKUP_MIGRATION_MISSING');
        }
        current = step(current);
        current.manifest = { ...(current.manifest || {}), version: version + 1 };
        steps.push(`${version}→${version + 1}`);
    }

    return { backup: current, fromVersion, toVersion: BACKUP_FORMAT_VERSION, steps };
}

module.exports = {
    BACKUP_FORMAT_VERSION,
    RETIRED_COLLECTIONS,
    STRING_ID_COLLECTIONS,
    BackupVersionError,
    getBackupVersion,
    migrateBackup,
    MIGRATIONS,
};
