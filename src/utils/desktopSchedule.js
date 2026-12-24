import { getDueReminders } from '../components/admin/dashboard/reminderUtils';
import { blocksFromNote } from '../components/admin/notes/noteUtils';
import { notePath } from './noteSlug';
import { siteHref } from './siteUrls';

// Reminders have a date but no time, so they are announced in the morning.
const REMINDER_HOUR = 9;
const DAYS_AHEAD = 3;
// Something that came due while the computer was off is still worth announcing for this long.
const LATE_MS = 12 * 60 * 60 * 1000;
const MAX_ITEMS = 200;

/**
 * Desktop notifications for the coming days: reminders on their day and when their warning
 * window opens, and note countdowns as they end. A key names one announcement; the app shows
 * each key once.
 */
export function buildSchedule({ reminders = [], notes = [], now = new Date(), t, formatNumber }) {
    const items = [];

    for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const at = new Date(day).setHours(REMINDER_HOUR, 0, 0, 0);
        getDueReminders(reminders, day)
            .filter(({ reminder, daysUntil }) => daysUntil === 0 || daysUntil === Number(reminder.leadDays))
            .forEach(({ reminder, nextDate, daysUntil }) => {
                const when = daysUntil === 0
                    ? t('admin.desktop.today')
                    : daysUntil === 1
                        ? t('admin.desktop.tomorrow')
                        : t('admin.desktop.inDays').replace('{count}', formatNumber(daysUntil));
                items.push({
                    key: `reminder:${reminder.id}:${nextDate}:${daysUntil}`,
                    at,
                    title: reminder.title,
                    body: [when, reminder.note].filter(Boolean).join(' · '),
                    path: siteHref('/admin'),
                });
            });
    }

    notes.filter((note) => !note.archived).forEach((note) => {
        blocksFromNote(note)
            .filter((block) => block.type === 'countdown' && block.dateTime)
            .forEach((block) => {
                const at = new Date(block.dateTime).getTime();
                if (Number.isNaN(at)) return;
                items.push({
                    key: `countdown:${note.id}:${block.id}:${block.dateTime}`,
                    at,
                    title: String(block.label || '').trim() || note.title,
                    body: t('admin.desktop.countdownEnded'),
                    path: siteHref(notePath(note)),
                });
            });
    });

    return items
        .filter(({ at }) => at > now.getTime() - LATE_MS)
        .sort((a, b) => a.at - b.at)
        .slice(0, MAX_ITEMS);
}
