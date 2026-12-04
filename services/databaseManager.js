/**
 * Database Management Service
 * Provides MongoDB storage metrics, backup export, and backup restore utilities
 * for personal_dashboard database.
 */

const { connectToDatabase } = require('../lib/db');
const { BSON } = require('mongodb');
const { BACKUP_FORMAT_VERSION, RETIRED_COLLECTIONS, migrateBackup } = require('./backupMigrations');
const { isInternalCollection, isRestorableCollectionName, getLastRestoreInfo, restoreCollectionsMap } = require('./backupRestore');

// Standard MongoDB Atlas M0 free tier limit: 512 MB
const DEFAULT_STORAGE_LIMIT_MB = 512;

/**
 * Assign user-friendly categories and display names to collections
 */
function getCollectionMetadata(name) {
    if (name.startsWith('cms_')) {
        const subtype = name.replace('cms_', '');
        return {
            category: 'CMS',
            label: `CMS: ${subtype.charAt(0).toUpperCase() + subtype.slice(1)}`,
            icon: 'cms',
        };
    }
    if (name.startsWith('assistant_')) {
        const subtype = name.replace('assistant_', '');
        return {
            category: 'Assistant',
            label: `Assistant: ${subtype.charAt(0).toUpperCase() + subtype.slice(1)}`,
            icon: 'assistant',
        };
    }
    if (name.startsWith('oauth_')) {
        const subtype = name.replace('oauth_', '');
        return {
            category: 'OAuth & MCP',
            label: `OAuth: ${subtype.charAt(0).toUpperCase() + subtype.slice(1)}`,
            icon: 'oauth',
        };
    }
    if (name.startsWith('networking_')) {
        const subtype = name.replace('networking_', '');
        return {
            category: 'Networking',
            label: `Networking: ${subtype.charAt(0).toUpperCase() + subtype.slice(1)}`,
            icon: 'networking',
        };
    }

    switch (name) {
        case 'todos':
            return { category: 'Tasks', label: 'Todos & Tasks', icon: 'todo' };
        case 'notes':
            return { category: 'Notes', label: 'Notes & Documents', icon: 'notes' };
        case 'expenses':
            return { category: 'Budget', label: 'Budget: Expenses', icon: 'budget' };
        case 'income':
            return { category: 'Budget', label: 'Budget: Income', icon: 'budget' };
        case 'budget_plans':
            return { category: 'Budget', label: 'Budget: Ayana Plans', icon: 'budget' };
        case 'recurring_reminders':
            return { category: 'Reminders', label: 'Reminders', icon: 'reminders' };
        case 'notification_reads':
            return { category: 'Reminders', label: 'Read notifications', icon: 'reminders' };
        case 'dashboard_settings':
            return { category: 'Settings', label: 'Dashboard Settings', icon: 'settings' };
        default:
            return {
                category: 'General',
                label: name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                icon: 'database',
            };
    }
}

/**
 * Format bytes to human readable string (KB, MB, GB)
 */
function formatBytes(bytes, decimals = 2) {
    if (bytes === 0 || !bytes) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Retrieve database storage statistics, collection metrics, and MongoDB Atlas capacity info.
 */
async function getDatabaseStats() {
    const db = await connectToDatabase();
    const dbName = db.databaseName || process.env.MONGODB_DB || 'personal_dashboard';

    // 1. Fetch cluster / db stats
    const rawDbStats = await db.command({ dbStats: 1 });

    // 2. Determine storage limit (default 512 MB for MongoDB Atlas M0 Free Tier)
    const limitMB = process.env.MONGODB_STORAGE_LIMIT_MB
        ? parseFloat(process.env.MONGODB_STORAGE_LIMIT_MB)
        : DEFAULT_STORAGE_LIMIT_MB;
    const limitBytes = limitMB * 1024 * 1024;

    // 3. Query all collections
    const collectionsList = await db.listCollections().toArray();
    const userCollections = collectionsList.filter((c) => !isInternalCollection(c.name));

    let totalDocsCalculated = 0;
    const collectionsDetail = [];

    for (const col of userCollections) {
        try {
            const cStats = await db.command({ collStats: col.name });
            const meta = getCollectionMetadata(col.name);
            totalDocsCalculated += cStats.count || 0;

            collectionsDetail.push({
                name: col.name,
                label: meta.label,
                category: meta.category,
                icon: meta.icon,
                count: cStats.count || 0,
                sizeBytes: cStats.size || 0,
                storageSizeBytes: cStats.storageSize || 0,
                indexSizeBytes: cStats.totalIndexSize || cStats.indexSize || 0,
                avgObjSizeBytes: cStats.avgObjSize || 0,
                sizeFormatted: formatBytes(cStats.size || 0),
                storageSizeFormatted: formatBytes(cStats.storageSize || 0),
            });
        } catch (_) {
            // Fallback for collections where collStats fails
            const count = await db.collection(col.name).countDocuments().catch(() => 0);
            totalDocsCalculated += count;
            const meta = getCollectionMetadata(col.name);
            collectionsDetail.push({
                name: col.name,
                label: meta.label,
                category: meta.category,
                icon: meta.icon,
                count,
                sizeBytes: 0,
                storageSizeBytes: 0,
                indexSizeBytes: 0,
                avgObjSizeBytes: 0,
                sizeFormatted: '0 B',
                storageSizeFormatted: '0 B',
            });
        }
    }

    // Sort collections by storage size descending, then count descending
    collectionsDetail.sort((a, b) => b.storageSizeBytes - a.storageSizeBytes || b.count - a.count);

    const dataSizeBytes = rawDbStats.dataSize || 0;
    const storageSizeBytes = rawDbStats.storageSize || 0;
    const indexSizeBytes = rawDbStats.indexSize || 0;
    const totalUsedBytes = storageSizeBytes + indexSizeBytes;
    const remainingBytes = Math.max(0, limitBytes - totalUsedBytes);
    const usedPercentage = Math.min(100, (totalUsedBytes / limitBytes) * 100);

    return {
        database: dbName,
        limitMB,
        limitBytes,
        limitFormatted: formatBytes(limitBytes),
        totalUsedBytes,
        totalUsedFormatted: formatBytes(totalUsedBytes),
        dataSizeBytes,
        dataSizeFormatted: formatBytes(dataSizeBytes),
        storageSizeBytes,
        storageSizeFormatted: formatBytes(storageSizeBytes),
        indexSizeBytes,
        indexSizeFormatted: formatBytes(indexSizeBytes),
        remainingBytes,
        remainingFormatted: formatBytes(remainingBytes),
        usedPercentage: parseFloat(usedPercentage.toFixed(2)),
        freePercentage: parseFloat((100 - usedPercentage).toFixed(2)),
        collectionsCount: userCollections.length,
        totalDocuments: rawDbStats.objects || totalDocsCalculated,
        avgDocSizeBytes: rawDbStats.avgObjSize || 0,
        avgDocSizeFormatted: formatBytes(rawDbStats.avgObjSize || 0),
        collections: collectionsDetail,
        timestamp: new Date().toISOString(),
        backupFormat: {
            version: BACKUP_FORMAT_VERSION,
            retiredCollections: RETIRED_COLLECTIONS,
        },
        lastRestore: await getLastRestoreInfo().catch(() => null),
    };
}

// Sign-in tokens for connected apps. Anyone holding them can act as you, so they are
// left out of backups unless asked for. They are not needed to rebuild the site: apps
// simply sign in again.
const SENSITIVE_COLLECTIONS = new Set(['oauth_tokens', 'oauth_codes']);

// Keep each downloaded page well under Vercel's 4.5 MB response limit
const PAGE_BYTE_BUDGET = 1.5 * 1024 * 1024;
const PAGE_MAX_DOCS = 2000;

async function listBackupCollections(db, includeSensitive) {
    const list = await db.listCollections({}, { nameOnly: true }).toArray();
    return list
        .map((c) => c.name)
        .filter((name) => !isInternalCollection(name))
        .filter((name) => includeSensitive || !SENSITIVE_COLLECTIONS.has(name))
        .sort((a, b) => a.localeCompare(b));
}

async function getIndexSpecs(db, name) {
    const indexes = await db.collection(name).indexes();
    return indexes.filter((idx) => idx.name !== '_id_').map(({ v, ns, ...spec }) => spec);
}

async function getSettingsFallbackDoc() {
    const { getDashboardSettings } = require('./settings');
    const currentSettings = await getDashboardSettings();
    return {
        _id: 'data_sources',
        calendar: currentSettings.calendar || {},
        news: currentSettings.news || {},
        weather: currentSettings.weather || {},
        updatedAt: currentSettings.updatedAt || new Date().toISOString(),
    };
}

/**
 * First step of a backup download: what will be in it.
 */
async function getBackupManifest({ includeSensitive = false } = {}) {
    const db = await connectToDatabase();
    const names = await listBackupCollections(db, includeSensitive);
    const collections = [];
    for (const name of names) {
        collections.push({
            name,
            count: await db.collection(name).countDocuments(),
            indexes: await getIndexSpecs(db, name),
        });
    }
    if (!names.includes('dashboard_settings')) {
        collections.push({ name: 'dashboard_settings', count: 0, indexes: [] });
    }

    let settings = null;
    try {
        const { getDashboardSettings } = require('./settings');
        settings = await getDashboardSettings();
    } catch (_) {}

    return {
        version: BACKUP_FORMAT_VERSION,
        format: 'ejson',
        exportedAt: new Date().toISOString(),
        database: db.databaseName || process.env.MONGODB_DB || 'personal_dashboard',
        includesSensitive: Boolean(includeSensitive),
        collections,
        settings,
    };
}

/**
 * One page of one collection, in a stable order (by _id). `after` is the last _id of the
 * previous page in canonical Extended JSON, so pages never skip or repeat documents.
 */
async function getBackupPage({ name, after = null, includeSensitive = false } = {}) {
    if (!isRestorableCollectionName(name)) {
        const err = new Error('Unknown collection.');
        err.status = 400;
        throw err;
    }
    if (!includeSensitive && SENSITIVE_COLLECTIONS.has(name)) {
        return { docs: [], next: null };
    }

    const db = await connectToDatabase();
    const filter = after ? { _id: { $gt: BSON.EJSON.parse(after, { relaxed: false }) } } : {};
    const cursor = db.collection(name).find(filter).sort({ _id: 1 }).limit(PAGE_MAX_DOCS);

    const docs = [];
    let bytes = 0;
    let lastId = null;
    let more = false;
    for await (const doc of cursor) {
        const serialized = BSON.EJSON.serialize(doc, { relaxed: true });
        const size = JSON.stringify(serialized).length;
        if (docs.length > 0 && bytes + size > PAGE_BYTE_BUDGET) {
            more = true;
            break;
        }
        docs.push(serialized);
        bytes += size;
        lastId = doc._id;
    }
    await cursor.close();
    if (!more && docs.length === PAGE_MAX_DOCS) more = true;

    // Always include the dashboard settings, even when they only exist as defaults
    if (name === 'dashboard_settings' && !after && docs.length === 0) {
        try {
            docs.push(await getSettingsFallbackDoc());
        } catch (_) {}
    }

    return {
        docs,
        next: more && lastId !== null ? BSON.EJSON.stringify(lastId, { relaxed: false }) : null,
    };
}

/**
 * Whole backup in one object. Used by scripts and the single-file endpoint; the admin page
 * downloads page by page instead so large databases still work.
 */
async function createDatabaseBackup({ includeSensitive = false } = {}) {
    const manifest = await getBackupManifest({ includeSensitive });
    const collections = {};
    const collectionCounts = {};
    const indexes = {};
    let totalDocuments = 0;
    for (const col of manifest.collections) {
        const docs = [];
        let after = null;
        do {
            const page = await getBackupPage({ name: col.name, after, includeSensitive });
            docs.push(...page.docs);
            after = page.next;
        } while (after);
        collections[col.name] = docs;
        collectionCounts[col.name] = docs.length;
        indexes[col.name] = col.indexes;
        totalDocuments += docs.length;
    }

    return {
        manifest: {
            version: manifest.version,
            exportedAt: manifest.exportedAt,
            database: manifest.database,
            totalCollections: Object.keys(collections).length,
            totalDocuments,
            format: 'ejson',
            collectionCounts,
            indexes,
            includesSensitive: manifest.includesSensitive,
            includesSettings: true,
        },
        settings: manifest.settings,
        collections,
    };
}

/**
 * Restores a whole backup in one call. Older backups are upgraded first; a backup from a
 * newer version of the site is refused. Uses the same safe steps as the admin page.
 */
async function restoreDatabaseBackup({ backup, mode = 'merge', selectedCollections = null } = {}) {
    const migration = migrateBackup(backup);
    const collectionsMap = migration.backup.collections;
    const available = Object.keys(collectionsMap).filter((name) => isRestorableCollectionName(name));
    if (available.length === 0) {
        throw new Error('Backup contains no collections to restore.');
    }
    const names = Array.isArray(selectedCollections) && selectedCollections.length > 0
        ? available.filter((c) => selectedCollections.includes(c))
        : available;
    if (names.length === 0) {
        throw new Error('None of the selected collections were found in the backup.');
    }

    const result = await restoreCollectionsMap({
        collectionsMap,
        mode,
        names,
        indexes: migration.backup.manifest?.indexes || {},
    });
    return {
        ...result,
        backupVersion: migration.fromVersion,
        formatVersion: migration.toVersion,
        migrationsApplied: migration.steps,
    };
}

module.exports = {
    getDatabaseStats,
    getBackupManifest,
    getBackupPage,
    createDatabaseBackup,
    restoreDatabaseBackup,
    getCollectionMetadata,
    formatBytes,
    DEFAULT_STORAGE_LIMIT_MB,
};
