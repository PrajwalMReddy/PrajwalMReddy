/**
 * Backup download, checking and restore for the admin page.
 *
 * Backups move in pieces rather than one request, so they keep working however large the
 * database grows (Vercel caps a single request or response at 4.5 MB). Each collection in a
 * downloaded file carries a document count and a SHA-256 checksum, so a damaged or edited
 * file is caught before anything is restored.
 */

import { migrateBackup, getBackupVersion } from '../../services/backupMigrations';

const API_BASE = '/api/data';
const CHUNK_BYTE_BUDGET = 1024 * 1024; // well under the 4.5 MB request limit
const CHUNK_MAX_DOCS = 1000;
const MAX_ATTEMPTS = 4;

export class BackupRequestError extends Error {
    constructor(message, { code, status } = {}) {
        super(message);
        this.name = 'BackupRequestError';
        this.code = code;
        this.status = status;
    }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Every request here is safe to repeat, so retry network failures, rate limits and server errors
async function call(path, { method = 'GET', body } = {}) {
    let lastError;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let res;
        try {
            res = await fetch(`${API_BASE}${path}`, {
                method,
                credentials: 'include',
                headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
                body: body !== undefined ? JSON.stringify(body) : undefined,
            });
        } catch (err) {
            lastError = new BackupRequestError(err.message, { code: 'NETWORK' });
            await sleep(500 * attempt);
            continue;
        }

        const data = await res.json().catch(() => ({}));
        if (res.ok) return data;

        lastError = new BackupRequestError(data.error || data.message || `HTTP ${res.status}`, {
            code: data.code,
            status: res.status,
        });
        if (res.status === 429) {
            const retryAfter = Number(res.headers.get('Retry-After')) || 5;
            await sleep(retryAfter * 1000);
            continue;
        }
        if (res.status >= 500) {
            await sleep(500 * attempt);
            continue;
        }
        throw lastError;
    }
    throw lastError;
}

async function sha256Hex(text) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const checksumOf = (docs) => sha256Hex(JSON.stringify(docs));

function saveFile(text, filename) {
    const blob = new Blob([text], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    return blob.size;
}

/**
 * Fetches every collection page by page into one backup.
 * onProgress({ collection, done, total })
 */
export async function createBackup({ includeSensitive = false, onProgress } = {}) {
    const sensitive = includeSensitive ? 'true' : 'false';
    const manifest = await call(`/backup/manifest?includeSensitive=${sensitive}`);

    const collections = {};
    const collectionCounts = {};
    const checksums = {};
    const indexes = {};
    let totalDocuments = 0;

    for (let i = 0; i < manifest.collections.length; i++) {
        const { name, indexes: colIndexes } = manifest.collections[i];
        onProgress?.({ collection: name, done: i, total: manifest.collections.length });
        const docs = [];
        let after = null;
        do {
            const query = new URLSearchParams({ name, includeSensitive: sensitive });
            if (after) query.set('after', after);
            const page = await call(`/backup/page?${query.toString()}`);
            docs.push(...page.docs);
            after = page.next;
        } while (after);

        collections[name] = docs;
        collectionCounts[name] = docs.length;
        checksums[name] = await checksumOf(docs);
        indexes[name] = colIndexes || [];
        totalDocuments += docs.length;
    }
    onProgress?.({ collection: null, done: manifest.collections.length, total: manifest.collections.length });

    return {
        manifest: {
            version: manifest.version,
            format: manifest.format,
            exportedAt: manifest.exportedAt,
            database: manifest.database,
            includesSensitive: manifest.includesSensitive,
            includesSettings: true,
            totalCollections: Object.keys(collections).length,
            totalDocuments,
            collectionCounts,
            checksums,
            indexes,
        },
        settings: manifest.settings,
        collections,
    };
}

/** Makes a backup and saves it as one file. */
export async function downloadBackup({ includeSensitive, filenamePrefix = 'personal-dashboard-backup', onProgress } = {}) {
    const backup = await createBackup({ includeSensitive, onProgress });
    const { exportedAt, totalDocuments } = backup.manifest;
    const timestamp = exportedAt.replace(/[:.]/g, '-').slice(0, 19);
    const filename = `${filenamePrefix}-${timestamp}.json`;
    const sizeBytes = saveFile(JSON.stringify(backup, null, 2), filename);
    return { filename, sizeBytes, totalDocuments };
}

/**
 * Checks a backup file against its own counts and checksums (older backups only have counts).
 * Returns the list of collections that do not match; empty means the file is intact.
 */
export async function findDamagedCollections(json) {
    const manifest = json?.manifest || {};
    const collections = json?.collections && typeof json.collections === 'object' ? json.collections : {};
    const damaged = [];

    const counts = manifest.collectionCounts || {};
    for (const [name, expected] of Object.entries(counts)) {
        const docs = collections[name];
        // Older backups could list a collection in the counts without including it
        if (docs === undefined && !manifest.checksums) continue;
        if (!Array.isArray(docs) || docs.length !== expected) damaged.push(name);
    }

    const checksums = manifest.checksums || {};
    for (const [name, expected] of Object.entries(checksums)) {
        if (damaged.includes(name)) continue;
        const docs = collections[name];
        if (!Array.isArray(docs) || (await checksumOf(docs)) !== expected) damaged.push(name);
    }
    return damaged;
}

export { migrateBackup, getBackupVersion };

function splitIntoChunks(docs) {
    const chunks = [];
    let current = [];
    let bytes = 0;
    for (const doc of docs) {
        const size = JSON.stringify(doc).length;
        if (current.length > 0 && (bytes + size > CHUNK_BYTE_BUDGET || current.length >= CHUNK_MAX_DOCS)) {
            chunks.push(current);
            current = [];
            bytes = 0;
        }
        current.push(doc);
        bytes += size;
    }
    if (current.length > 0) chunks.push(current);
    return chunks;
}

/**
 * Restores the chosen collections from a backup already upgraded with migrateBackup.
 * If anything fails, the restore is cancelled and live data is left as it was.
 * onProgress({ collection, done, total })
 */
export async function restoreBackup({ backup, names, mode, onProgress }) {
    const indexes = backup.manifest?.indexes || {};
    const collections = names.map((name) => ({
        name,
        count: backup.collections[name].length,
        indexes: indexes[name] || [],
    }));
    const { restoreId } = await call('/restore/begin', { method: 'POST', body: { mode, collections } });

    let failed = 0;
    const errors = [];
    try {
        for (let i = 0; i < names.length; i++) {
            const name = names[i];
            onProgress?.({ collection: name, done: i, total: names.length });
            for (const docs of splitIntoChunks(backup.collections[name])) {
                const res = await call('/restore/chunk', { method: 'POST', body: { restoreId, name, docs } });
                failed += res.failed || 0;
                errors.push(...(res.errors || []));
            }
        }
        onProgress?.({ collection: null, done: names.length, total: names.length });
        const result = await call('/restore/commit', { method: 'POST', body: { restoreId } });
        return { ...result, totalFailed: failed, errors: errors.slice(0, 3) };
    } catch (err) {
        try {
            await call('/restore/abort', { method: 'POST', body: { restoreId } });
        } catch (_) {
            // Staging is cleared at the start of the next restore anyway
        }
        throw err;
    }
}
