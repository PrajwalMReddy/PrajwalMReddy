/** How long some audio is, in words: "1 h 43 min" */
export const durationText = (seconds, { t, formatNumber }) => {
    const minutes = Math.max(1, Math.round(seconds / 60));
    const hours = Math.floor(minutes / 60);
    return hours
        ? t('admin.library.listen.hoursMinutes', { h: formatNumber(hours), m: formatNumber(minutes % 60) })
        : t('admin.library.listen.minutes', { m: formatNumber(minutes) });
};
