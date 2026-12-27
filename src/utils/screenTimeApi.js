import { cleanSettings } from '../../lib/screenTime';
import { hasDesktop, markUsageSaved, setUsageRules, takeUsage } from './desktop';

const API = '/api/screen-time';

async function request(path, options = {}) {
    const res = await fetch(`${API}${path}`, {
        credentials: 'include',
        ...options,
        headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
    return data;
}

const put = (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body) });

export async function loadScreenTime(from, to) {
    const { days, settings } = await request(`?from=${from}&to=${to}`);
    // What was kept for use without internet can be from a day without categories
    return { days, settings: cleanSettings(settings) };
}
export const saveScreenTimeSettings = (change) => put('/settings', change);

/** Uploads what the desktop app has recorded since the last time. Does nothing in a browser. */
export async function syncUsage() {
    if (!hasDesktop('take_usage')) return;
    const { device, deviceName, days } = await takeUsage();
    for (const { day, revision, entries } of days) {
        await put(`/days/${device}_${day}`, { deviceName, entries });
        await markUsageSaved(day, revision);
    }
}

/** Tells the app when to say that a daily limit is used up. */
export async function sendUsageRules({ items }, { t, formatNumber }) {
    if (!hasDesktop('set_usage_rules')) return;
    await setUsageRules({
        limits: items.filter((item) => item.limit).map(({ key, limit }) => ({
            key,
            seconds: limit * 60,
            title: t('admin.screenTime.limitReachedTitle'),
            body: t('admin.screenTime.limitReachedBody')
                .replace('{name}', key.replace(/^\w+:/, ''))
                .replace('{count}', formatNumber(limit)),
        })),
    });
}

export async function syncUsageRules(helpers) {
    if (!hasDesktop('set_usage_rules')) return;
    const today = new Date().toISOString().slice(0, 10);
    const { settings } = await loadScreenTime(today, today);
    await sendUsageRules(settings, helpers);
}
