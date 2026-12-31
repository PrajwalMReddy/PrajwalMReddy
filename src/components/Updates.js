import React, {useEffect} from 'react';
import SideNav from './SideNav';
import Footer from './Footer';
import Timeline, {pick} from './Timeline';
import {useContent} from '../utils/ContentContext';

// Life updates by month, edited in Admin → CMS → Updates. Linked from the About page.
const Updates = () => {
    const {t, language, loading, rawContent: {updates: data}} = useContent();

    useEffect(() => {
        document.title = t('pageTitles.updates');
    }, [t]);

    const items = data?.items || [];

    return (
        <div id="app-root">
            <SideNav/>
            <main className={`now-page updates-page${loading ? ' is-loading' : ''}`}>
                <h1 id="now-heading">{pick(data?.heading, language) || t('updatesTitle')}</h1>
                <p className="now-intro">{pick(data?.intro, language) || t('updatesIntro')}</p>
                {loading ? (
                    <div className="blog-loading">{t('loading')}</div>
                ) : items.length === 0 ? (
                    <p className="now-empty">{t('nowEmpty')}</p>
                ) : <Timeline items={items}/>}
            </main>
            <Footer/>
        </div>
    );
};

export default Updates;
