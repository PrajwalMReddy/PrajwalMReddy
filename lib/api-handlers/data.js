/**
 * Database storage, backup and restore, all under /api/data:
 *   GET  /stats              collections, document counts and storage use
 *   GET  /backup/manifest    what a backup will contain
 *   GET  /backup/page        one page of one collection (?name=&after=)
 *   GET  /backup             whole backup as one file (small databases and scripts)
 *   POST /restore            whole backup in one request (small backups and scripts)
 *   POST /restore/begin      start a staged restore
 *   POST /restore/chunk      add documents to it
 *   POST /restore/commit     swap the staged data in
 *   POST /restore/abort      cancel it
 * Backups leave out sign-in tokens unless ?includeSensitive=true.
 * See services/backupRestore.js for how a restore keeps live data safe.
 */

const { requireAuth } = require('../auth');
const { enforceRateLimit } = require('../../services/rateLimiter');

const BASE = '/api/data';

const dbm = () => require('../../services/databaseManager');
const restore = () => require('../../services/backupRestore');
const includeSensitive = (req) => String(req.query.includeSensitive) === 'true';

const ROUTES = {
    'GET /stats': async (req, res) => res.status(200).json(await dbm().getDatabaseStats()),

    'GET /backup/manifest': async (req, res) =>
        res.status(200).json(await dbm().getBackupManifest({ includeSensitive: includeSensitive(req) })),

    'GET /backup/page': async (req, res) =>
        res.status(200).json(await dbm().getBackupPage({
            name: req.query.name,
            after: req.query.after || null,
            includeSensitive: includeSensitive(req),
        })),

    'GET /backup': async (req, res) => {
        const backup = await dbm().createDatabaseBackup({ includeSensitive: includeSensitive(req) });
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="personal-dashboard-backup-${timestamp}.json"`);
        return res.status(200).send(JSON.stringify(backup));
    },

    'POST /restore': async (req, res) => {
        const body = req.body || {};
        if (!body.backup) {
            return res.status(400).json({ error: 'Backup data payload is required.' });
        }
        const result = await dbm().restoreDatabaseBackup({
            backup: body.backup,
            mode: body.mode,
            selectedCollections: body.selectedCollections,
        });
        return res.status(200).json({ success: true, ...result });
    },

    'POST /restore/begin': async (req, res) => {
        const { mode, collections } = req.body || {};
        return res.status(200).json(await restore().beginRestore({ mode, collections }));
    },

    'POST /restore/chunk': async (req, res) => {
        const { restoreId, name, docs } = req.body || {};
        return res.status(200).json(await restore().writeRestoreChunk({ restoreId, name, docs }));
    },

    'POST /restore/commit': async (req, res) => {
        const { restoreId } = req.body || {};
        return res.status(200).json({ success: true, ...(await restore().commitRestore({ restoreId })) });
    },

    'POST /restore/abort': async (req, res) => {
        const { restoreId } = req.body || {};
        return res.status(200).json(await restore().abortRestore({ restoreId }));
    },
};

module.exports = async function dataHandler(req, res) {
    if (!requireAuth(req, res)) return;
    if (!enforceRateLimit(req, res, { maxRequests: 150, windowMs: 60 * 1000 })) return;

    const subPath = (req.routePath || '').slice(BASE.length) || '/';
    const route = ROUTES[`${req.method} ${subPath}`];
    if (!route) {
        const known = Object.keys(ROUTES).some((key) => key.endsWith(` ${subPath}`));
        return known
            ? res.status(405).json({ error: 'Method not allowed' })
            : res.status(404).json({ error: 'Not found', path: req.routePath });
    }

    try {
        return await route(req, res);
    } catch (err) {
        if (err && (err.name === 'RestoreError' || err.name === 'BackupVersionError' || err.status)) {
            return res.status(err.status || 400).json({ error: err.message, code: err.code });
        }
        console.error(`Data API error (${req.method} ${subPath}):`, err);
        return res.status(500).json({ error: err.message || 'Internal server error' });
    }
};
