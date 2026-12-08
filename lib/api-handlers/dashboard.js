/**
 * Dashboard feeds and settings, all under /api/dashboard:
 *   GET  /news                      news (categorized, or flat with limit/offset;
 *                                   feed=following for followed authors and publications)
 *   GET  /weather                   weather for the saved or given location
 *   GET  /calendar                  events from the calendar feed
 *   GET  /settings                  dashboard settings
 *   PUT  /settings                  update dashboard settings
 *   POST /settings/test-calendar    check a calendar (.ics) link
 *   POST /settings/test-location    check a weather location
 */

const { requireAuth } = require('../auth');
const { enforceRateLimit } = require('../../services/rateLimiter');

const BASE = '/api/dashboard';

const param = (query, name) => (query[name] === undefined ? null : String(query[name]));
const isFresh = (query) => param(query, 'fresh') === 'true';

async function getNews(req, res) {
    const { fetchCategorizedNews, getFlatNewsFeed, getFollowingFeed, getNewsByTopic, getNewsByRegion } = require('../../services/news');
    const query = req.query;
    const topic = param(query, 'topic');
    const region = param(query, 'region');
    const limit = param(query, 'limit');
    const offset = param(query, 'offset');

    const feed = param(query, 'feed');
    if (feed === 'following' || param(query, 'format') === 'flat' || limit !== null || offset !== null) {
        const getFeed = feed === 'following' ? getFollowingFeed : getFlatNewsFeed;
        return res.status(200).json(await getFeed({
            limit: limit ? Number(limit) : 20,
            offset: offset ? Number(offset) : 0,
            forceFresh: isFresh(query),
        }));
    }
    if (topic) return res.status(200).json(await getNewsByTopic(topic));
    if (region) return res.status(200).json({ region, articles: await getNewsByRegion(region) });
    return res.status(200).json(await fetchCategorizedNews(isFresh(query)));
}

async function getWeather(req, res) {
    const { fetchWeatherContext } = require('../../services/context');
    const lat = parseFloat(param(req.query, 'lat'));
    const lon = parseFloat(param(req.query, 'lon'));
    const weather = await fetchWeatherContext({
        location: param(req.query, 'location') || undefined,
        lat: Number.isNaN(lat) ? undefined : lat,
        lon: Number.isNaN(lon) ? undefined : lon,
        forceFresh: isFresh(req.query),
    });
    return res.status(200).json(weather);
}

async function getCalendar(req, res) {
    const { fetchCalendar } = require('../../services/calendar');
    const timeframe = param(req.query, 'timeframe') || 'upcoming';
    // Fresh unless asked otherwise: the feed changes often and is cheap to read
    const forceFresh = param(req.query, 'fresh') !== 'false';
    return res.status(200).json(await fetchCalendar(timeframe, forceFresh));
}

async function getSettings(req, res) {
    const { getDashboardSettings } = require('../../services/settings');
    return res.status(200).json(await getDashboardSettings(isFresh(req.query)));
}

async function putSettings(req, res) {
    const { updateDashboardSettings } = require('../../services/settings');
    const settings = await updateDashboardSettings(req.body || {});
    return res.status(200).json({ success: true, settings });
}

async function testCalendar(req, res) {
    const { testIcsFeed } = require('../../services/settings');
    const result = await testIcsFeed((req.body || {}).icsUrl);
    return res.status(result.success ? 200 : 400).json(result);
}

async function testLocation(req, res) {
    const { resolveGeocoding } = require('../../services/context');
    const location = String((req.body || {}).location || '').trim();
    if (!location) {
        return res.status(400).json({ success: false, error: 'Location query is required.' });
    }
    const resolved = await resolveGeocoding(location);
    if (!resolved) {
        return res.status(200).json({
            success: false,
            error: `Could not find any location matching "${location}". Check the spelling or try adding a state/country (e.g. "Seattle, WA" or "Bengaluru, India").`,
        });
    }
    return res.status(200).json({
        success: true,
        location: resolved.name,
        latitude: resolved.latitude,
        longitude: resolved.longitude,
        country: resolved.country,
        countryCode: resolved.countryCode,
    });
}

const ROUTES = {
    'GET /news': getNews,
    'GET /weather': getWeather,
    'GET /calendar': getCalendar,
    'GET /settings': getSettings,
    'PUT /settings': putSettings,
    'POST /settings/test-calendar': testCalendar,
    'POST /settings/test-location': testLocation,
};

module.exports = async function dashboardHandler(req, res) {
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
        console.error(`Dashboard API error (${req.method} ${subPath}):`, err);
        return res.status(500).json({ error: err.message || 'Internal server error' });
    }
};
