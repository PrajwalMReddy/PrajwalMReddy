/**
 * Admin dashboard feeds and settings (/api/dashboard/*) and storage stats (/api/data/stats).
 * Backup download and restore live in ./backupClient.js.
 */

import { tStatic } from '../locales';

const API_BASE = '/api/dashboard';

async function request(url, options = {}) {
    const hasBody = options.body !== undefined;
    const res = await fetch(url, {
        credentials: 'include',
        ...options,
        headers: {
            ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers,
        },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(tStatic('admin.errors.requestFailed'));
    }
    return data;
}

export const dashboardApi = {
    // Flat or categorized news
    getNews: (params = {}) => request(`${API_BASE}/news?${new URLSearchParams(params).toString()}`),

    // Weather for the saved or given location
    getWeather: (params = {}) => {
        const queryParams = new URLSearchParams(params).toString();
        return request(`${API_BASE}/weather${queryParams ? `?${queryParams}` : ''}`);
    },

    // Events from the calendar feed
    getCalendar: (timeframe = 'upcoming', options = {}) => {
        const queryParams = new URLSearchParams({
            timeframe,
            fresh: options.fresh !== false ? 'true' : 'false',
            _t: Date.now().toString(),
        });
        return request(`${API_BASE}/calendar?${queryParams.toString()}`);
    },

    // Live data sources settings
    getSettings: (params = {}) => {
        const queryParams = new URLSearchParams(params).toString();
        return request(`${API_BASE}/settings${queryParams ? `?${queryParams}` : ''}`);
    },
    updateSettings: (settings) =>
        request(`${API_BASE}/settings`, {
            method: 'PUT',
            body: JSON.stringify(settings),
        }),
    testCalendarFeed: (icsUrl) =>
        request(`${API_BASE}/settings/test-calendar`, {
            method: 'POST',
            body: JSON.stringify({ icsUrl }),
        }),
    testLocation: (location) =>
        request(`${API_BASE}/settings/test-location`, {
            method: 'POST',
            body: JSON.stringify({ location }),
        }),

    // Database storage
    getDatabaseStats: () => request('/api/data/stats'),
};
