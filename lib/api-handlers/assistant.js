/**
 * Dashboard data routes (all under /api/assistant for historical reasons):
 * news, weather, calendar and Outlook, dashboard settings, storage stats, backups and restore.
 */

const { requireAuth } = require('../auth');
const { enforceRateLimit } = require('../../services/rateLimiter');
const {
    getOutlookAuthUrl,
    exchangeCodeForTokens,
    fetchOutlookCalendar,
    getOutlookUserProfile,
    initiateDeviceCodeFlow,
    pollDeviceCodeToken,
} = require('../../services/outlook');
const {
    fetchCategorizedNews,
    getFlatNewsFeed,
    getNewsByTopic,
    getNewsByRegion,
} = require('../../services/news');

module.exports = async function assistantHandler(req, res) {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '');
    const method = req.method;

    // Allow OAuth callback and weather endpoint without session cookie
    if (pathname !== '/api/assistant/outlook/callback' && pathname !== '/api/assistant/weather') {
        // 1. Enforce Admin Authentication
        if (!requireAuth(req, res)) return;
    }

    // 2. Enforce Sliding Window Rate Limiting
    if (!enforceRateLimit(req, res, { maxRequests: 150, windowMs: 60 * 1000 })) {
        return;
    }

    try {
        // -------------------------------------------------------------
        // GET /api/assistant/news (Retrieve Categorized Multi-Beat or Flat News)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/news' && method === 'GET') {
            const topic = url.searchParams.get('topic');
            const region = url.searchParams.get('region');
            const format = url.searchParams.get('format');
            const limit = url.searchParams.get('limit');
            const offset = url.searchParams.get('offset');
            const forceFresh = url.searchParams.get('fresh') === 'true';

            if (format === 'flat' || limit !== null || offset !== null) {
                const flatData = await getFlatNewsFeed({
                    limit: limit ? Number(limit) : 20,
                    offset: offset ? Number(offset) : 0,
                    forceFresh,
                });
                return res.status(200).json(flatData);
            }

            if (topic) {
                const topicData = await getNewsByTopic(topic);
                return res.status(200).json(topicData);
            }
            if (region) {
                const regionArticles = await getNewsByRegion(region);
                return res.status(200).json({ region, articles: regionArticles });
            }

            const newsData = await fetchCategorizedNews(forceFresh);
            return res.status(200).json(newsData);
        }

        // -------------------------------------------------------------
        // GET /api/assistant/weather (Independent Live Weather)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/weather' && method === 'GET') {
            const { fetchWeatherContext } = require('../../services/context');
            const locationQuery = url.searchParams.get('location') || undefined;
            const lat = url.searchParams.get('lat') ? parseFloat(url.searchParams.get('lat')) : undefined;
            const lon = url.searchParams.get('lon') ? parseFloat(url.searchParams.get('lon')) : undefined;
            const forceFresh = url.searchParams.get('fresh') === 'true';
            const weather = await fetchWeatherContext({
                location: locationQuery,
                lat: !isNaN(lat) ? lat : undefined,
                lon: !isNaN(lon) ? lon : undefined,
                forceFresh,
            });
            return res.status(200).json(weather);
        }

        // -------------------------------------------------------------
        // GET /api/assistant/settings (Retrieve Live Data Source Settings)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/settings' && method === 'GET') {
            const { getDashboardSettings } = require('../../services/settings');
            const forceFresh = url.searchParams.get('fresh') === 'true';
            const settings = await getDashboardSettings(forceFresh);
            return res.status(200).json(settings);
        }

        // -------------------------------------------------------------
        // PUT /api/assistant/settings (Update Live Data Source Settings)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/settings' && method === 'PUT') {
            const { updateDashboardSettings } = require('../../services/settings');
            const updates = req.body || {};
            const updated = await updateDashboardSettings(updates);
            return res.status(200).json({ success: true, settings: updated });
        }


        // -------------------------------------------------------------
        // POST /api/assistant/settings/test-calendar (Verify ICS URL)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/settings/test-calendar' && method === 'POST') {
            const { testIcsFeed } = require('../../services/settings');
            const { icsUrl } = req.body || {};
            const result = await testIcsFeed(icsUrl);
            return res.status(result.success ? 200 : 400).json(result);
        }

        // -------------------------------------------------------------
        // POST /api/assistant/settings/test-location (Verify Weather Location)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/settings/test-location' && method === 'POST') {
            const { resolveGeocoding } = require('../../services/context');
            const { location } = req.body || {};
            const cleanLoc = (location || '').trim();
            if (!cleanLoc) {
                return res.status(400).json({ success: false, error: 'Location query is required.' });
            }
            const resolved = await resolveGeocoding(cleanLoc);
            if (resolved) {
                return res.status(200).json({
                    success: true,
                    location: resolved.name,
                    latitude: resolved.latitude,
                    longitude: resolved.longitude,
                    country: resolved.country,
                    countryCode: resolved.countryCode,
                });
            }
            return res.status(200).json({
                success: false,
                error: `Could not find any location matching "${cleanLoc}". Check the spelling or try adding a state/country (e.g. "Seattle, WA" or "Bengaluru, India").`,
            });
        }

        // -------------------------------------------------------------
        // GET /api/assistant/data/stats (Retrieve MongoDB Storage Metrics)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/data/stats' && method === 'GET') {
            const { getDatabaseStats } = require('../../services/databaseManager');
            const stats = await getDatabaseStats();
            return res.status(200).json(stats);
        }

        // -------------------------------------------------------------
        // Backups and restore (see services/backupRestore.js for the restore steps)
        // -------------------------------------------------------------
        if (pathname.startsWith('/api/assistant/data/backup') || pathname.startsWith('/api/assistant/data/restore')) {
            const db = require('../../services/databaseManager');
            const restore = require('../../services/backupRestore');
            const includeSensitive = url.searchParams.get('includeSensitive') === 'true';
            const body = req.body || {};
            try {
                // GET /data/backup/manifest: what a backup will contain
                if (pathname === '/api/assistant/data/backup/manifest' && method === 'GET') {
                    return res.status(200).json(await db.getBackupManifest({ includeSensitive }));
                }
                // GET /data/backup/page: one page of one collection
                if (pathname === '/api/assistant/data/backup/page' && method === 'GET') {
                    const page = await db.getBackupPage({
                        name: url.searchParams.get('name'),
                        after: url.searchParams.get('after') || null,
                        includeSensitive,
                    });
                    return res.status(200).json(page);
                }
                // GET /data/backup: whole backup as one file (small databases and scripts)
                if (pathname === '/api/assistant/data/backup' && method === 'GET') {
                    const backup = await db.createDatabaseBackup({ includeSensitive });
                    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    res.setHeader('Content-Disposition', `attachment; filename="personal-dashboard-backup-${timestamp}.json"`);
                    return res.status(200).send(JSON.stringify(backup));
                }
                // POST /data/restore: whole backup in one request (small backups and scripts)
                if (pathname === '/api/assistant/data/restore' && method === 'POST') {
                    if (!body.backup) {
                        return res.status(400).json({ error: 'Backup data payload is required.' });
                    }
                    const result = await db.restoreDatabaseBackup({
                        backup: body.backup,
                        mode: body.mode,
                        selectedCollections: body.selectedCollections,
                    });
                    return res.status(200).json({ success: true, ...result });
                }
                if (pathname === '/api/assistant/data/restore/begin' && method === 'POST') {
                    return res.status(200).json(await restore.beginRestore({ mode: body.mode, collections: body.collections }));
                }
                if (pathname === '/api/assistant/data/restore/chunk' && method === 'POST') {
                    return res.status(200).json(await restore.writeRestoreChunk({ restoreId: body.restoreId, name: body.name, docs: body.docs }));
                }
                if (pathname === '/api/assistant/data/restore/commit' && method === 'POST') {
                    return res.status(200).json({ success: true, ...(await restore.commitRestore({ restoreId: body.restoreId })) });
                }
                if (pathname === '/api/assistant/data/restore/abort' && method === 'POST') {
                    return res.status(200).json(await restore.abortRestore({ restoreId: body.restoreId }));
                }
            } catch (err) {
                if (err && (err.name === 'RestoreError' || err.name === 'BackupVersionError' || err.status)) {
                    return res.status(err.status || 400).json({ error: err.message, code: err.code });
                }
                throw err;
            }
        }

        // -------------------------------------------------------------
        if (pathname === '/api/assistant/prewarm' && method === 'POST') {
            const prewarmRes = await prewarmAssistantCache();
            return res.status(prewarmRes.success ? 200 : 500).json(prewarmRes);
        }

        // -------------------------------------------------------------
        // GET /api/assistant/outlook/profile (Connected User Info)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/outlook/profile' && method === 'GET') {
            const profile = await getOutlookUserProfile();
            return res.status(200).json(profile);
        }

        // -------------------------------------------------------------
        // POST /api/assistant/outlook/device-code (Start Device Code Auth)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/outlook/device-code' && method === 'POST') {
            const { clientId } = req.body || {};
            try {
                const deviceData = await initiateDeviceCodeFlow(clientId);
                return res.status(200).json(deviceData);
            } catch (err) {
                return res.status(400).json({ error: err.message });
            }
        }

        // -------------------------------------------------------------
        // POST /api/assistant/outlook/device-poll (Poll Device Code Auth)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/outlook/device-poll' && method === 'POST') {
            const { deviceCode, clientId } = req.body || {};
            if (!deviceCode) {
                return res.status(400).json({ error: 'deviceCode is required.' });
            }
            const tokenRes = await pollDeviceCodeToken(deviceCode, clientId);
            return res.status(200).json(tokenRes);
        }

        // -------------------------------------------------------------
        // GET /api/assistant/calendar (Retrieve Outlook Calendar Events)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/calendar' && method === 'GET') {
            const timeframe = url.searchParams.get('timeframe') || 'upcoming';
            const forceFresh = url.searchParams.get('fresh') !== 'false';
            const calendar = await fetchOutlookCalendar(timeframe, forceFresh);
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            return res.status(200).json(calendar);
        }

        // -------------------------------------------------------------
        // GET /api/assistant/outlook/auth (Initiate Outlook OAuth)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/outlook/auth' && method === 'GET') {
            const host = req.headers.host || 'localhost:3000';
            const protocol = req.headers['x-forwarded-proto'] || 'http';
            const redirectUri = `${protocol}://${host}/api/assistant/outlook/callback`;
            const authUrl = getOutlookAuthUrl(redirectUri);

            if (!authUrl) {
                return res.status(400).json({
                    error: 'MS_GRAPH_CLIENT_ID is not configured in .env',
                    setupInstructions: 'Set MS_GRAPH_CLIENT_ID and MS_GRAPH_CLIENT_SECRET in .env from Azure App Registration.',
                });
            }

            res.writeHead(302, { Location: authUrl });
            return res.end();
        }

        // -------------------------------------------------------------
        // GET /api/assistant/outlook/callback (OAuth Callback Handler)
        // -------------------------------------------------------------
        if (pathname === '/api/assistant/outlook/callback' && method === 'GET') {
            const code = url.searchParams.get('code');
            const error = url.searchParams.get('error');
            const errorDesc = url.searchParams.get('error_description');

            if (error) {
                return res.status(400).send(`
                    <html>
                    <body style="font-family: sans-serif; padding: 2rem; max-width: 600px; margin: auto;">
                        <h2 style="color: #dc2626;">Outlook Authorization Failed</h2>
                        <p><strong>Error:</strong> ${error}</p>
                        <p>${errorDesc || ''}</p>
                        <a href="/admin">&larr; Back to Admin Dashboard</a>
                    </body>
                    </html>
                `);
            }

            if (!code) {
                return res.status(400).json({ error: 'Authorization code missing from callback.' });
            }

            const host = req.headers.host || 'localhost:3000';
            const protocol = req.headers['x-forwarded-proto'] || 'http';
            const redirectUri = `${protocol}://${host}/api/assistant/outlook/callback`;

            try {
                const tokenData = await exchangeCodeForTokens(code, redirectUri);
                const refreshToken = tokenData.refresh_token;

                return res.status(200).send(`
                    <html>
                    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 3rem 1.5rem; max-width: 720px; margin: auto; line-height: 1.6; color: #1e293b;">
                        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 1.5rem 2rem;">
                            <h2 style="color: #166534; margin-top: 0;">Outlook Connected Successfully!</h2>
                            <p>Microsoft Graph has granted read-only access to your <strong>Calendar</strong> and <strong>Email Inbox</strong>.</p>
                            <p>To persist this connection, add this refresh token to your <code>.env</code> file:</p>
                            <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 1rem; position: relative;">
                                <code id="envCode" style="font-size: 0.85rem; word-break: break-all; display: block;">MS_GRAPH_REFRESH_TOKEN=${refreshToken || 'Token received in session'}</code>
                            </div>
                            <div style="margin-top: 1.5rem;">
                                <a href="/admin" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 0.6rem 1.25rem; border-radius: 6px; text-decoration: none; font-weight: 600;">&larr; Return to Admin Dashboard</a>
                            </div>
                        </div>
                    </body>
                    </html>
                `);
            } catch (exchangeErr) {
                return res.status(500).send(`
                    <html>
                    <body style="font-family: sans-serif; padding: 2rem; max-width: 600px; margin: auto;">
                        <h2 style="color: #dc2626;">Token Exchange Error</h2>
                        <p>${exchangeErr.message}</p>
                        <a href="/admin">&larr; Back to Admin Dashboard</a>
                    </body>
                    </html>
                `);
            }
        }

        return res.status(404).json({ error: 'Not found', path: pathname });
    } catch (err) {
        console.error('Assistant API Route Error:', err);
        return res.status(500).json({ error: err.message || 'Internal server error' });
    }
};
