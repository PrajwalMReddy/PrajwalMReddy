import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import SideNav from './SideNav';
import Footer from './Footer';
import {useContent} from '../utils/ContentContext';

// /collections: interesting things I've come across, edited in Admin → CMS → Collections (stored as "now").
// Two views of the same items: grouped by section (the default) or as a timeline by month.
// Each section doubles as a kind, so the tabs above filter either view; the view switch sits at the row's right.
// The view and filter live in the address (?view=timeline&kind=<section id>) so a view can be shared.
const pick = (field, language) => {
    if (!field) return '';
    if (typeof field === 'string') return field;
    return field[language] || field.en || field.kn || '';
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

// Newest first; items without a date keep their place after the dated ones.
const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');

const Now = () => {
    const {t, language, formatDate} = useContent();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [params, setParams] = useSearchParams();

    const view = params.get('view') === 'timeline' ? 'timeline' : 'sections';
    const kind = params.get('kind') || 'all';

    useEffect(() => {
        document.title = t('pageTitles.now');
    }, [t]);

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

    const heading = pick(data?.heading, language) || t('nowTitle');
    const intro = pick(data?.intro, language) || t('nowIntro');

    // Items saved before dates existed take the page's last-updated date.
    const sections = useMemo(() => {
        const fallbackDate = DATE_RE.test(data?.updatedAt || '') ? data.updatedAt.slice(0, 10) : '';
        return (data?.sections || [])
            .filter((s) => Array.isArray(s.items) && s.items.length > 0)
            .map((s) => ({
                ...s,
                items: s.items
                    .map((item) => ({...item, date: DATE_RE.test(item.date || '') ? item.date.slice(0, 10) : fallbackDate}))
                    .sort(byDateDesc),
            }));
    }, [data]);

    const activeKind = sections.some((s) => s.id === kind) ? kind : 'all';
    const shown = activeKind === 'all' ? sections : sections.filter((s) => s.id === activeKind);

    const months = useMemo(() => {
        if (view !== 'timeline') return [];
        const all = shown.flatMap((s) => s.items.map((item) => ({...item, kindTitle: s.title, kindId: s.id})));
        all.sort(byDateDesc);
        const groups = [];
        for (const item of all) {
            const key = item.date ? item.date.slice(0, 7) : '';
            const last = groups[groups.length - 1];
            if (last && last.key === key) last.items.push(item);
            else groups.push({key, items: [item]});
        }
        return groups;
    }, [view, shown]);

    const setParam = (name, value, fallback) => {
        const next = new URLSearchParams(params);
        if (value === fallback) next.delete(name);
        else next.set(name, value);
        setParams(next, {replace: true});
    };

    const itemText = (item) => (
        item.url ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer">{pick(item.text, language)}</a>
        ) : pick(item.text, language)
    );

    const itemNote = (item) => {
        const note = pick(item.note, language);
        return note ? <p className="now-item-note">{note}</p> : null;
    };

    return (
        <div id="app-root">
            <SideNav/>
            <main className="now-page">
                <h1 id="now-heading">{heading}</h1>
                <p className="now-intro">{intro}</p>
                {data?.updatedAt && (
                    <p className="now-updated">{t('nowUpdated', {date: formatDate(data.updatedAt)})}</p>
                )}

                {loading ? (
                    <div className="blog-loading">{t('loading')}</div>
                ) : sections.length === 0 ? (
                    <p className="now-empty">{t('nowEmpty')}</p>
                ) : (
                    <>
                        <div className="now-toolbar">
                            {sections.length > 1 && (
                                <div className="now-filters" role="group" aria-label={t('nowFilterLabel')}>
                                    {[{id: 'all'}, ...sections].map((s) => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            className={`now-chip${activeKind === s.id ? ' active' : ''}`}
                                            aria-pressed={activeKind === s.id}
                                            onClick={() => setParam('kind', s.id, 'all')}
                                        >
                                            {s.id === 'all' ? t('nowFilterAll') : pick(s.title, language)}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <div className="now-view-toggle" role="group" aria-label={t('nowViewLabel')}>
                                {['sections', 'timeline'].map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        className={`now-view-btn${view === v ? ' active' : ''}`}
                                        aria-pressed={view === v}
                                        onClick={() => setParam('view', v, 'sections')}
                                    >
                                        {v === 'sections' ? t('nowViewSections') : t('nowViewTimeline')}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {view === 'sections' ? (
                            <div className="now-sections">
                                {shown.map((section) => (
                                    <section key={section.id} className="now-section">
                                        <h2 className="now-section-title">{pick(section.title, language)}</h2>
                                        <ul className="now-list">
                                            {section.items.map((item) => (
                                                <li key={item.id} className="now-item">
                                                    <div className="now-item-main">
                                                        <span className="now-item-text">{itemText(item)}</span>
                                                        {item.date && (
                                                            <time className="now-item-date" dateTime={item.date}>
                                                                {formatDate(item.date)}
                                                            </time>
                                                        )}
                                                    </div>
                                                    {itemNote(item)}
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                ))}
                            </div>
                        ) : (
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
                        )}
                    </>
                )}
            </main>
            <Footer/>
        </div>
    );
};

export default Now;
