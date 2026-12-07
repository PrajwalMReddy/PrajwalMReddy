import React, {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import SideNav from './SideNav';
import Footer from './Footer';
import {useContent} from '../utils/ContentContext';

// The Collections pages, edited in Admin → CMS → Collections (stored as "now").
// /collections/now is a snapshot: the current picks under their section headings, each with its note.
// /collections/archive (archive prop) lists past items by month: an item moves there on its own once
// the month of its date is over. It is not in the menu or the
// sitemap; a quiet line at the bottom of the snapshot links to it.
const pick = (field, language) => {
    if (!field) return '';
    if (typeof field === 'string') return field;
    return field[language] || field.en || field.kn || '';
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

// Newest first; items without a date keep their place after the dated ones.
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');

// The visitor's current month as YYYY-MM; an item dated in an earlier month is a past pick.
const currentMonth = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const isPast = (date, month) => Boolean(date) && date.slice(0, 7) < month;

const Now = ({archive = false}) => {
    const {t, language, formatDate} = useContent();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        document.title = archive ? t('pageTitles.nowArchive') : t('pageTitles.now');
    }, [t, archive]);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const res = await fetch(`/api/cms/content?type=now&_t=${Date.now()}`);
                if (res.ok && !cancelled) setData(await res.json());
            } catch {
                /* the page still shows its title and the empty message */
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        window.addEventListener('cms-content-updated', load);
        return () => {
            cancelled = true;
            window.removeEventListener('cms-content-updated', load);
        };
    }, []);

    // Items saved before dates existed take the page's last-updated date.
    // Each page keeps only its own items: current picks here, past ones in the archive.
    const {sections, hasPast} = useMemo(() => {
        const fallbackDate = DATE_RE.test(data?.updatedAt || '') ? data.updatedAt.slice(0, 10) : '';
        const month = currentMonth();
        let anyPast = false;
        const kept = (data?.sections || [])
            .map((s) => ({
                ...s,
                items: (Array.isArray(s.items) ? s.items : [])
                    .map((item) => ({...item, date: DATE_RE.test(item.date || '') ? item.date.slice(0, 10) : fallbackDate}))
                    .filter((item) => {
                        const past = isPast(item.date, month);
                        if (past) anyPast = true;
                        return past === archive;
                    })
                    .sort(byDateDesc),
            }))
            .filter((s) => s.items.length > 0);
        return {sections: kept, hasPast: anyPast};
    }, [data, archive]);

    const months = useMemo(() => {
        if (!archive) return [];
        const all = sections.flatMap((s) => s.items.map((item) => ({...item, kindTitle: s.title, kindId: s.id})));
        all.sort(byDateDesc);
        const groups = [];
        for (const item of all) {
            const key = item.date ? item.date.slice(0, 7) : '';
            const last = groups[groups.length - 1];
            if (last && last.key === key) last.items.push(item);
            else groups.push({key, items: [item]});
        }
        return groups;
    }, [archive, sections]);

    const itemText = (item) => (
        item.url ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer">{pick(item.text, language)}</a>
        ) : pick(item.text, language)
    );

    const itemNote = (item) => {
        const note = pick(item.note, language);
        return note ? <p className="now-item-note">{note}</p> : null;
    };

    const heading = archive ? t('nowArchiveTitle') : (pick(data?.heading, language) || t('nowTitle'));
    const intro = archive ? t('nowArchiveIntro') : (pick(data?.intro, language) || t('nowIntro'));

    return (
        <div id="app-root">
            <SideNav/>
            <main className={`now-page${archive ? ' now-page-archive' : ''}`}>
                <h1 id="now-heading">{heading}</h1>
                <p className="now-intro">{intro}</p>
                {!archive && data?.updatedAt && (
                    <p className="now-updated">{t('nowUpdated', {date: formatDate(data.updatedAt)})}</p>
                )}

                {loading ? (
                    <div className="blog-loading">{t('loading')}</div>
                ) : sections.length === 0 ? (
                    <p className="now-empty">{archive ? t('nowArchiveEmpty') : t('nowEmpty')}</p>
                ) : archive ? (
                    <ol className="now-timeline">
                        {months.map((group) => (
                            <li key={group.key || 'undated'} className="now-month">
                                {group.key && (
                                    <h2 className="now-month-title">
                                        <time dateTime={group.key}>
                                            {formatDate(group.key, {month: 'long', day: false})}
                                        </time>
                                    </h2>
                                )}
                                <ul className="now-month-list">
                                    {group.items.map((item) => (
                                        <li key={`${item.kindId}-${item.id}`} className="now-entry">
                                            <div className="now-entry-meta">
                                                {item.date && (
                                                    <time dateTime={item.date}>
                                                        {formatDate(item.date, {year: false})}
                                                    </time>
                                                )}
                                                <span className="now-entry-kind">{pick(item.kindTitle, language)}</span>
                                            </div>
                                            <div className="now-entry-text">{itemText(item)}</div>
                                            {itemNote(item)}
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <div className="now-sections">
                        {sections.map((section) => (
                            <section key={section.id} className="now-section">
                                <h2 className="now-section-title">{pick(section.title, language)}</h2>
                                <ul className="now-list">
                                    {section.items.map((item) => (
                                        <li key={item.id} className="now-item">
                                            <span className="now-item-text">{itemText(item)}</span>
                                            {itemNote(item)}
                                            {item.date && (
                                                <time className="now-item-date" dateTime={item.date}>
                                                    {formatDate(item.date)}
                                                </time>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>
                )}

                {!loading && (archive ? (
                    <p className="now-more">
                        <Link to="/collections/now">{t('nowArchiveBack')}</Link>
                    </p>
                ) : hasPast && (
                    <p className="now-more">
                        <Link to="/collections/archive">{t('nowArchiveLink')}</Link>
                    </p>
                ))}
            </main>
            <Footer/>
        </div>
    );
};

export default Now;
