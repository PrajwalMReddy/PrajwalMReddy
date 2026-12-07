import React, {useEffect, useState} from 'react';
import SideNav from './SideNav';
import Footer from './Footer';
import {useContent} from '../utils/ContentContext';

// /collections: interesting things I've come across, edited in Admin → CMS → Collections (stored as "now").
const pick = (field, language) => {
    if (!field) return '';
    if (typeof field === 'string') return field;
    return field[language] || field.en || field.kn || '';
};

const Now = () => {
    const {t, language, formatDate} = useContent();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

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
    const sections = (data?.sections || []).filter((s) => Array.isArray(s.items) && s.items.length > 0);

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
                    <div className="now-sections">
                        {sections.map((section) => (
                            <section key={section.id} className="now-section">
                                <h2 className="now-section-title">{pick(section.title, language)}</h2>
                                <ul className="now-list">
                                    {section.items.map((item) => (
                                        <li key={item.id} className="now-item">
                                            {item.url ? (
                                                <a href={item.url} target="_blank" rel="noopener noreferrer">
                                                    {pick(item.text, language)}
                                                </a>
                                            ) : pick(item.text, language)}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>
                )}
            </main>
            <Footer/>
        </div>
    );
};

export default Now;
