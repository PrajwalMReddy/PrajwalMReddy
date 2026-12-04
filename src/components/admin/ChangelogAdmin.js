import React, { useMemo, useState } from 'react';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import { CHANGELOG, CHANGELOG_AREAS } from '../../data/changelog';

// Entries grouped by day, newest day first; within a day they keep their order in the file
const groupByDate = (entries) => {
    const groups = new Map();
    entries.forEach((entry) => {
        if (!groups.has(entry.date)) groups.set(entry.date, []);
        groups.get(entry.date).push(entry);
    });
    return Array.from(groups.entries())
        .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
        .map(([date, items]) => ({ date, items }));
};

const ChangelogAdmin = () => {
    const { t, language, formatDate, formatNumber } = useContent();
    const [area, setArea] = useState('all');

    const usedAreas = useMemo(
        () => CHANGELOG_AREAS.filter((a) => CHANGELOG.some((entry) => entry.area === a)),
        []
    );

    const days = useMemo(
        () => groupByDate(area === 'all' ? CHANGELOG : CHANGELOG.filter((entry) => entry.area === area)),
        [area]
    );

    const shown = days.reduce((sum, day) => sum + day.items.length, 0);

    return (
        <AdminLayout title={t('admin.changelog.title')} documentTitle={t('pageTitles.adminChangelog')}>
            <div className="changelog">
                <p className="changelog-subtitle">
                    {t('admin.changelog.subtitle')}
                    <span className="changelog-count">{shown === 1 ? t('admin.changelog.countOne') : t('admin.changelog.count', { count: formatNumber(shown) })}</span>
                </p>

                <div className="changelog-filters" role="group" aria-label={t('admin.changelog.title')}>
                    {['all', ...usedAreas].map((key) => (
                        <button
                            key={key}
                            type="button"
                            className={`changelog-filter ${area === key ? 'active' : ''}`}
                            aria-pressed={area === key}
                            onClick={() => setArea(key)}
                        >
                            {key === 'all' ? t('admin.changelog.all') : t(`admin.changelog.areas.${key}`)}
                        </button>
                    ))}
                </div>

                {days.length === 0 ? (
                    <p className="admin-empty">{t('admin.changelog.empty')}</p>
                ) : (
                    <ol className="changelog-days">
                        {days.map(({ date, items }) => (
                            <li key={date} className="changelog-day">
                                <h2 className="changelog-date">
                                    <time dateTime={date}>{formatDate(date, { month: 'long' })}</time>
                                </h2>
                                <ul className="changelog-entries">
                                    {items.map((entry, i) => (
                                        <li key={`${date}-${i}`} className="changelog-entry">
                                            <span className={`changelog-area changelog-area-${entry.area}`}>
                                                {t(`admin.changelog.areas.${entry.area}`)}
                                            </span>
                                            <span className="changelog-text">{entry[language]}</span>
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </AdminLayout>
    );
};

export default ChangelogAdmin;
