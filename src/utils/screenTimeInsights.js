const MINUTE = 60;
const LATE_HOURS = [23, 0, 1, 2, 3, 4];

export const addDays = (date, count) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);

/**
 * The day, week (from Sunday) or month (from the 1st) that a date is in: { first, last }, and
 * compareFrom, the start of what it is compared with. A day is compared with the seven before it.
 */
export function screenTimeRange(period, date) {
    const [year, month] = [date.getFullYear(), date.getMonth()];
    if (period === 'month') {
        return { first: new Date(year, month, 1), last: new Date(year, month + 1, 0), compareFrom: new Date(year, month - 1, 1) };
    }
    const first = addDays(date, period === 'week' ? -date.getDay() : 0);
    return { first, last: addDays(first, period === 'week' ? 6 : 0), compareFrom: addDays(first, -7) };
}

/** The same date one period earlier (by = -1) or later (by = 1), never after today. */
export function stepScreenTime(period, date, by, now = new Date()) {
    const [year, month] = [date.getFullYear(), date.getMonth() + by];
    const moved = period === 'month'
        ? new Date(year, month, Math.min(date.getDate(), new Date(year, month + 1, 0).getDate()))
        : addDays(date, by * (period === 'week' ? 7 : 1));
    return moved > now ? addDays(now, 0) : moved;
}

/**
 * What stands out in a period and what to do about it, most useful first.
 * now and before are summaries from lib/screenTime.js; the day counts are days with recordings.
 * Returns [{ id, item?, seconds?, count?, percent?, hour?, suggestLimit? }]; the page words them.
 */
export function screenTimeInsights({ now, nowDays, before, beforeDays, overLimit = [] }) {
    const found = [];
    if (!nowDays) return found;
    const perDay = (seconds) => seconds / nowDays;

    overLimit.slice(0, 2).forEach(({ item, count }) => found.push({ id: 'overLimit', item, count }));

    const worst = now.items.find((item) => item.kind === 'distracting' && !item.limit);
    if (worst && perDay(worst.seconds) >= 20 * MINUTE) {
        // A third less is a change that can be kept up
        const suggestLimit = Math.max(10, Math.round((perDay(worst.seconds) / MINUTE) * (2 / 3) / 5) * 5);
        found.push({ id: 'topDistraction', item: worst, seconds: perDay(worst.seconds), suggestLimit });
    }

    const late = perDay(LATE_HOURS.reduce((sum, hour) => sum + now.hours[hour], 0));
    if (late >= 20 * MINUTE) found.push({ id: 'late', seconds: late });

    if (beforeDays) {
        const old = new Map(before.items.map((item) => [item.key, item.seconds / beforeDays]));
        const rise = now.items
            .filter((item) => item.kind !== 'focus')
            .map((item) => ({ item, seconds: perDay(item.seconds) - (old.get(item.key) || 0) }))
            .filter(({ item, seconds }) => seconds >= 20 * MINUTE && seconds >= (old.get(item.key) || 0) * 0.25)
            .sort((a, b) => b.seconds - a.seconds)[0];
        if (rise && rise.item !== worst) found.push({ id: 'rise', ...rise });

        const less = before.kinds.distracting / beforeDays - perDay(now.kinds.distracting);
        if (less >= 10 * MINUTE) found.push({ id: 'lessDistraction', seconds: less });
    }

    const [unsorted] = now.items.filter((item) => item.kind === 'neutral');
    if (unsorted && now.kinds.neutral > now.total / 2 && perDay(unsorted.seconds) >= 10 * MINUTE) {
        found.push({ id: 'unsorted', item: unsorted });
    }

    if (now.focusHours && now.kinds.focus >= 2 * 60 * MINUTE) {
        const hour = now.focusHours.indexOf(Math.max(...now.focusHours));
        found.push({ id: 'bestHour', hour });
    }
    return found;
}
