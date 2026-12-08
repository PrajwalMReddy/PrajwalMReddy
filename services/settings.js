/**
 * Dashboard External Data Sources Settings Service
 * Manages dynamic configuration for Calendar, News, and Weather stored in MongoDB.
 * Eliminates all hardcoded subscription URLs, news topics, and locations.
 */

const { connectToDatabase } = require('../lib/db');

const SETTINGS_DOC_ID = 'data_sources';

// Initial schema used when initializing settings
const INITIAL_DEFAULT_SETTINGS = {
    calendar: {
        icsUrl: process.env.OUTLOOK_CALENDAR_ICS_URL || '',
        htmlUrl: process.env.OUTLOOK_CALENDAR_HTML_URL || '',
        label: 'Calendar (.ics)',
        enabled: true,
    },
    news: {
        enabled: true,
        maxArticlesPerChannel: 5,
        tags: [],
        following: [],
        followingWindowDays: 7,
    },
    weather: {
        enabled: true,
        defaultLocation: '',
        defaultUnit: 'F',
        latitude: null,
        longitude: null,
    },
};

const SECTIONS = Object.keys(INITIAL_DEFAULT_SETTINGS);

/**
 * One rule for every section: defaults, then what is stored, then the update.
 * A section holds only the fields its defaults declare, so a retired setting
 * drops out on read and leaves the database on the next save.
 * A field whose default is a list stays a list: a value that is not one is ignored.
 */
function mergeSection(name, ...layers) {
    const defaults = INITIAL_DEFAULT_SETTINGS[name];
    const merged = { ...defaults };
    for (const layer of layers) {
        if (!layer || typeof layer !== 'object') continue;
        for (const [key, value] of Object.entries(layer)) {
            if (!(key in defaults)) continue;
            if (Array.isArray(defaults[key]) && !Array.isArray(value)) continue;
            merged[key] = value;
        }
    }
    return merged;
}

function mergeSettings(...layers) {
    const merged = {};
    for (const name of SECTIONS) {
        merged[name] = mergeSection(name, ...layers.map((layer) => layer && layer[name]));
    }
    return merged;
}

const DOWNSTREAM_CACHES = [
    ['./context', 'clearCache'],
    ['./news', 'clearNewsCache'],
    ['./calendar', 'clearIcsCache'],
];

let cachedSettings = null;
let lastFetchTime = 0;
const SETTINGS_CACHE_TTL_MS = 60 * 1000; // 1 minute in-memory cache

/**
 * Clear settings memory cache so updates/restorations take effect immediately
 */
function clearSettingsCache() {
    cachedSettings = null;
    lastFetchTime = 0;
}

/**
 * Retrieve current external data source settings from MongoDB
 */
async function getDashboardSettings(forceFresh = false) {
    const now = Date.now();
    if (!forceFresh && cachedSettings && (now - lastFetchTime) < SETTINGS_CACHE_TTL_MS) {
        return cachedSettings;
    }

    try {
        const db = await connectToDatabase();
        let doc = await db.collection('dashboard_settings').findOne({ _id: SETTINGS_DOC_ID });

        if (!doc) {
            // First time initialization in database
            const initialDoc = {
                _id: SETTINGS_DOC_ID,
                ...INITIAL_DEFAULT_SETTINGS,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };
            await db.collection('dashboard_settings').insertOne(initialDoc);
            doc = initialDoc;
        }

        cachedSettings = {
            ...mergeSettings(doc),
            updatedAt: doc.updatedAt || new Date().toISOString(),
        };
        lastFetchTime = now;
        return cachedSettings;
    } catch (err) {
        console.warn('Dashboard Settings: DB error, returning defaults:', err.message);
        return mergeSettings();
    }
}

/**
 * Update dashboard external data source settings in MongoDB
 */
async function updateDashboardSettings(updates = {}) {
    const db = await connectToDatabase();
    const current = await getDashboardSettings(true);

    const merged = {
        ...mergeSettings(current, updates),
        updatedAt: new Date().toISOString(),
    };

    await db.collection('dashboard_settings').updateOne(
        { _id: SETTINGS_DOC_ID },
        { $set: merged },
        { upsert: true }
    );

    // Update in-memory cache and invalidate downstream caches
    cachedSettings = merged;
    lastFetchTime = Date.now();

    // Clear downstream caches so changes reflect immediately
    for (const [modulePath, fnName] of DOWNSTREAM_CACHES) {
        try {
            const fn = require(modulePath)[fnName];
            if (typeof fn === 'function') fn();
        } catch (_) {}
    }

    return merged;
}

/**
 * Test an ICS Calendar Subscription URL
 */
async function testIcsFeed(icsUrl) {
    if (!icsUrl || typeof icsUrl !== 'string' || !icsUrl.trim()) {
        return { success: false, error: 'ICS URL is required.' };
    }

    try {
        const response = await fetch(icsUrl.trim(), {
            headers: {
                'User-Agent': 'PersonalWebsite-CalendarService/1.0',
                'Accept': 'text/calendar, text/plain, */*',
            },
        });

        if (!response.ok) {
            return {
                success: false,
                error: `HTTP ${response.status}: ${response.statusText}`,
            };
        }

        const text = await response.text();
        if (!text.includes('BEGIN:VCALENDAR')) {
            return {
                success: false,
                error: 'The provided URL did not return a valid iCalendar (BEGIN:VCALENDAR) feed.',
            };
        }

        // Count VEVENT items
        const eventMatches = text.match(/BEGIN:VEVENT/gi) || [];
        return {
            success: true,
            eventCount: eventMatches.length,
            message: `Feed verified successfully (${eventMatches.length} events found).`,
        };
    } catch (err) {
        return {
            success: false,
            error: err.message || 'Failed to connect to the ICS calendar URL.',
        };
    }
}

module.exports = {
    getDashboardSettings,
    updateDashboardSettings,
    testIcsFeed,
    clearSettingsCache,
    INITIAL_DEFAULT_SETTINGS,
};
