/**
 * A time log widget's sessions. The block stores:
 *
 *   timeLog: {
 *     startedAt: 1765480000000 | null,                     // when the running session began
 *     sessions: [{ start: 1765480000000, ms: 1500000, note: '' }],
 *   }
 *
 * Only the start of a running session is stored, never a ticking count, so a log keeps running
 * across reloads and shows the same time on every device, the dashboard and the PDF.
 */

const MINUTE_MS = 60 * 1000;

const dayKeyOf = (ms) => {
    const date = new Date(ms);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const startOfDay = (ms) => {
    const date = new Date(ms);
    date.setHours(0, 0, 0, 0);
    return date.getTime();
};

/** The stored sessions, oldest first, each { start, ms, note }. Unreadable ones are left out. */
export const timeLogSessions = (block) =>
    (Array.isArray(block?.timeLog?.sessions) ? block.timeLog.sessions : [])
        .filter((s) => s && Number.isFinite(Number(s.start)) && Number(s.ms) > 0)
        .map((s) => ({ start: Number(s.start), ms: Number(s.ms), note: typeof s.note === 'string' ? s.note : '' }))
        .sort((a, b) => a.start - b.start);

/** When the running session began, or null when the log is stopped. */
export const timeLogStartedAt = (block) => {
    const started = Number(block?.timeLog?.startedAt);
    return Number.isFinite(started) && started > 0 ? started : null;
};

/** Milliseconds in the running session (0 when stopped). */
export const timeLogRunningMs = (block, now) => {
    const started = timeLogStartedAt(block);
    return started ? Math.max(0, now - started) : 0;
};

/** Every session, the running one included, as { start, ms, note }. */
const allSessions = (block, now) => {
    const sessions = timeLogSessions(block);
    const started = timeLogStartedAt(block);
    return started ? [...sessions, { start: started, ms: Math.max(0, now - started), note: '' }] : sessions;
};

/** Milliseconds logged from `from` (a time) on, the running session included. */
export const timeLogMsSince = (block, now, from = -Infinity) =>
    allSessions(block, now).filter((s) => s.start >= from).reduce((sum, s) => sum + s.ms, 0);

/** Milliseconds logged today, and in the last 7 days (today included). */
export const timeLogTodayMs = (block, now) => timeLogMsSince(block, now, startOfDay(now));
export const timeLogWeekMs = (block, now) => timeLogMsSince(block, now, startOfDay(now) - 6 * 24 * 60 * MINUTE_MS);

/** Minutes logged per day, earliest first: [{ day: 'YYYY-MM-DD', ms }]. A session counts on the day it began. */
export const timeLogDays = (block, now) => {
    const days = new Map();
    allSessions(block, now).forEach((s) => {
        const key = dayKeyOf(s.start);
        days.set(key, (days.get(key) || 0) + s.ms);
    });
    return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, ms]) => ({ day, ms }));
};

/** The day a session began, as YYYY-MM-DD. */
export const sessionDay = (session) => dayKeyOf(session.start);

/** Milliseconds as minutes, to 1 decimal place. */
export const toMinutes = (ms) => Math.round((ms / MINUTE_MS) * 10) / 10;

/* ---------- changes ---------- */

const changes = (block, next) => ({
    timeLog: {
        startedAt: timeLogStartedAt(block),
        sessions: timeLogSessions(block),
        ...next,
    },
});

/** Starts a session now. */
export const startTimeLog = (block, now) => changes(block, { startedAt: now });

/** Stops the running session and keeps it (a session under a second is dropped). */
export const stopTimeLog = (block, now) => {
    const started = timeLogStartedAt(block);
    if (!started) return changes(block, {});
    const ms = Math.max(0, now - started);
    const sessions = timeLogSessions(block);
    return changes(block, { startedAt: null, sessions: ms >= 1000 ? [...sessions, { start: started, ms, note: '' }] : sessions });
};

/** Sets a session's note; index counts the stored sessions, oldest first. */
export const setSessionNote = (block, index, note) =>
    changes(block, { sessions: timeLogSessions(block).map((s, at) => (at === index ? { ...s, note } : s)) });

/** Removes a session; index counts the stored sessions, oldest first. */
export const removeSession = (block, index) =>
    changes(block, { sessions: timeLogSessions(block).filter((_, at) => at !== index) });

/** The changes that store sessions as a log's whole set, stopped: [{ day: 'YYYY-MM-DD', minutes, note }]. */
export const timeLogFromDays = (entries) => ({
    timeLog: {
        startedAt: null,
        sessions: entries
            .map(({ day, minutes, note }) => {
                const [y, m, d] = String(day).split('-').map(Number);
                return { start: new Date(y, m - 1, d).getTime(), ms: Math.round(minutes * MINUTE_MS), note: String(note ?? '') };
            })
            .filter((s) => Number.isFinite(s.start) && s.ms > 0)
            .sort((a, b) => a.start - b.start),
    },
});

/** A length of time as h:mm:ss (or m:ss under an hour). */
export const clockText = (ms) => {
    const total = Math.floor(Math.max(0, ms) / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
