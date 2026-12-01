export const REMINDERS_API = '/api/reminders';
export const REMINDER_TYPES = ['birthday', 'bill', 'other'];
export const REMINDER_REPEATS = ['none', 'yearly', 'monthly', 'weekly'];
export const DEFAULT_REPEAT = 'none';
export const DEFAULT_LEAD_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

function parseKey(key) {
    const match = String(key || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function toKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

// Same day-of-month, clamped for short months (31st -> 30th, Feb 29 -> Feb 28)
function clampedDate(year, month, day) {
    return new Date(year, month, Math.min(day, daysInMonth(year, month)));
}

/**
 * Next date on or after `today` that the reminder falls on.
 * A reminder whose start date is still ahead waits for that date.
 * Returns null for a one-time reminder whose date has passed.
 */
export function getNextOccurrence(reminder, today = new Date()) {
    const anchor = parseKey(reminder?.date);
    if (!anchor) return null;
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    // One-time reminders happen once, on their date
    if (!reminder.repeat || reminder.repeat === 'none') return anchor >= start ? anchor : null;

    if (anchor >= start && reminder.repeat !== 'yearly') return anchor;

    let next;
    if (reminder.repeat === 'weekly') {
        const offset = (anchor.getDay() - start.getDay() + 7) % 7;
        next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    } else if (reminder.repeat === 'monthly') {
        next = clampedDate(start.getFullYear(), start.getMonth(), anchor.getDate());
        if (next < start) next = clampedDate(start.getFullYear(), start.getMonth() + 1, anchor.getDate());
    } else {
        // yearly (birthdays use their birth date as the anchor, so the year may be long past)
        next = clampedDate(start.getFullYear(), anchor.getMonth(), anchor.getDate());
        if (next < start) next = clampedDate(start.getFullYear() + 1, anchor.getMonth(), anchor.getDate());
        if (anchor > next) next = anchor;
    }
    return next;
}

/**
 * Reminders whose next date is within their warning window, soonest first.
 */
export function getDueReminders(reminders = [], today = new Date()) {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return reminders
        .map((reminder) => {
            const next = getNextOccurrence(reminder, start);
            if (!next) return null;
            const daysUntil = Math.round((next - start) / DAY_MS);
            return { reminder, nextDate: toKey(next), daysUntil };
        })
        .filter((item) => item && item.daysUntil <= (Number(item.reminder.leadDays) || 0))
        .sort((a, b) => a.daysUntil - b.daysUntil);
}

export function getNextOccurrenceKey(reminder) {
    const next = getNextOccurrence(reminder);
    return next ? toKey(next) : null;
}
