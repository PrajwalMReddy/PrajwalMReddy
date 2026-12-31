import React, {useEffect, useMemo} from 'react';
import {Link} from 'react-router-dom';
import SideNav from './SideNav';
import Footer from './Footer';
import Timeline, {pick, DATE_RE, byDateDesc, ItemText, ItemNote} from './Timeline';
import {useContent} from '../utils/ContentContext';

// The Collections pages, edited in Admin → CMS → Collections (stored as "now").
// /collections/now is a snapshot: the current picks under their section headings, each with its note.
// Each section shows only its CURRENT_LIMIT newest items; adding one more moves the oldest to
// /collections/archive (archive prop), which lists past items by month. The archive is not in the menu
// or the sitemap; a quiet line at the bottom of the snapshot links to it.

// How many picks a section keeps on the current page. Keep in step with CmsNow.js.
const CURRENT_LIMIT = 10;

const Now = ({archive = false}) => {
    const {t, language, formatDate, loading, rawContent: {now: data}} = useContent();

    useEffect(() => {
        document.title = archive ? t('pageTitles.nowArchive') : t('pageTitles.now');
    }, [t, archive]);

    // Items saved before dates existed take the page's last-updated date.
    // Each page keeps only its own items: current picks here, past ones in the archive.
    const {sections, hasPast} = useMemo(() => {
        const fallbackDate = DATE_RE.test(data?.updatedAt || '') ? data.updatedAt.slice(0, 10) : '';
        let anyPast = false;
        const kept = (data?.sections || [])
            .map((s) => {
                const items = (Array.isArray(s.items) ? s.items : [])
                    .map((item) => ({...item, date: DATE_RE.test(item.date || '') ? item.date.slice(0, 10) : fallbackDate}))
                    .sort(byDateDesc);
                if (items.length > CURRENT_LIMIT) anyPast = true;
                return {...s, items: archive ? items.slice(CURRENT_LIMIT) : items.slice(0, CURRENT_LIMIT)};
            })
            .filter((s) => s.items.length > 0);
        return {sections: kept, hasPast: anyPast};
    }, [data, archive]);

    const heading = archive ? t('nowArchiveTitle') : (pick(data?.heading, language) || t('nowTitle'));
    const intro = archive ? t('nowArchiveIntro') : (pick(data?.intro, language) || t('nowIntro'));

    return (
        <div id="app-root">
            <SideNav/>
            <main className={`now-page${archive ? ' now-page-archive' : ''}${loading ? ' is-loading' : ''}`}>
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
                    <Timeline
                        items={sections.flatMap((s) => s.items.map((item) => ({...item, id: `${s.id}-${item.id}`, kind: s.title})))}
                    />
                ) : (
                    <div className="now-sections">
                        {sections.map((section) => (
                            <section key={section.id} className="now-section">
                                <h2 className="now-section-title">{pick(section.title, language)}</h2>
                                <ul className="now-list">
                                    {section.items.map((item) => (
                                        <li key={item.id} className="now-item">
                                            <span className="now-item-text"><ItemText item={item}/></span>
                                            <ItemNote item={item}/>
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
