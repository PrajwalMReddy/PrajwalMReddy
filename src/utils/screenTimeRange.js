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
