/**
 * A habit's days. A habit block stores them in one map, keyed by day:
 *
 *   habitDays: { '2026-12-11': { done: true, note: 'ran 5 km' }, '2026-12-12': { note: 'rest' } }
 *
 * A day is kept only while it is ticked or has a note. Habits saved before December 2026 kept two
 * maps instead (habitCompletions: { day: true }, habitNotes: { day: text }); habitDays reads those
 * too, and the first change writes the habit in the new shape. Backups are converted by
 * services/backupMigrations.js (version 5 → 6).
 */

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

const cleanDay = (day) => {
    const done = Boolean(day?.done);
    const note = typeof day?.note === 'string' ? day.note : '';
    if (!done && !note.trim()) return null;
    return { ...(done ? { done: true } : {}), ...(note.trim() ? { note } : {}) };
};

/** Every kept day of a habit: { 'YYYY-MM-DD': { done?, note? } }. */
export const habitDays = (block) => {
    const days = {};
    Object.entries(block?.habitCompletions || {}).forEach(([key, done]) => {
        if (done && DAY_KEY.test(key)) days[key] = { ...days[key], done: true };
    });
    Object.entries(block?.habitNotes || {}).forEach(([key, note]) => {
        if (DAY_KEY.test(key) && String(note ?? '').trim()) days[key] = { ...days[key], note: String(note) };
    });
    Object.entries(block?.habitDays || {}).forEach(([key, day]) => {
        if (!DAY_KEY.test(key)) return;
        const clean = cleanDay(day);
        if (clean) days[key] = clean;
        else delete days[key];
    });
    return days;
};

/** The changes that store days as a habit's whole set of days, in the current shape. */
export const habitDaysChanges = (days) => {
    const kept = {};
    Object.entries(days || {})
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([key, day]) => {
            const clean = DAY_KEY.test(key) ? cleanDay(day) : null;
            if (clean) kept[key] = clean;
        });
    return { habitDays: kept, habitCompletions: undefined, habitNotes: undefined };
};

/** The changes that set one day of a habit: change is { done } and/or { note }. */
export const withHabitDay = (block, key, change) => {
    const days = habitDays(block);
    return habitDaysChanges({ ...days, [key]: { ...days[key], ...change } });
};

/** Whether a day is ticked. */
export const isHabitDone = (days, key) => Boolean(days[key]?.done);

/** A day's note, as stored (it may have spaces at either end while it is being typed). */
export const habitNote = (days, key) => days[key]?.note || '';

/** The days ticked, earliest first, as YYYY-MM-DD keys. */
export const habitDoneKeys = (days) => Object.keys(days).filter((key) => days[key].done).sort();
