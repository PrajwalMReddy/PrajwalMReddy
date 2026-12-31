import React, {useEffect, useRef, useState} from 'react';
import {useContent} from '../utils/ContentContext';
import SideNav from './SideNav';
import Footer from './Footer';
import ProjectCard from './ProjectCard';
import About from './About';
import {Link} from 'react-router-dom';
import {colorStopsDark, colorStopsLight, getInterpolatedColorAtPercent, isDarkMode} from '../utils/colorUtils';
import {TimelineEntry, ItemNote, ItemText, byDateDesc, pick} from './Timeline';
import ExperienceCard from './ExperienceCard';
import {chunkArray, getImage} from '../utils/componentUtils';

// "I'm Prajwal Reddy" in other languages and scripts. Clicking the line on the home page
// steps through them in this order, whichever language the site is in.
const NAME_CYCLE = [
    {lang: 'kn', lead: 'ನಾನು ', name: 'ಪ್ರಜ್ವಲ ರೆಡ್ಡಿ'},
    {lang: 'te', lead: 'నేను ', name: 'ప్రజ్వల్ రెడ్డి'},
    {lang: 'ta', lead: 'நான் ', name: 'பிரஜ்வல் ரெட்டி'},
    {lang: 'ml', lead: 'ഞാൻ ', name: 'പ്രജ്വൽ റെഡ്ഡി'},
    {lang: 'sa', lead: 'अहं ', name: 'प्रज्वलः रेड्डी', trail: ' अस्मि'},
    {lang: 'si', lead: 'මම ', name: 'ප්‍රජ්වල් රෙඩ්ඩි'},
    {lang: 'jv', lead: 'ꦄꦏꦸ ', name: 'ꦥꦿꦗ꧀ꦮꦭ ꦫꦺꦝ꧀ꦝꦶ'},
    {lang: 'th', lead: 'ผมชื่อ', name: 'ปรัชวัล เรดดี'},
    {lang: 'en', lead: "I'm ", name: '[ˈprɐ.dʒʋəl ˈrɛ.ɖːi]'},
];

const LATEST_UPDATES = 3;

const Home = () => {
    const {t, projects, experiences, homeContent, rawContent, language, loading} = useContent();
    const [isCycling, setIsCycling] = useState(false);
    const [lastColor, setLastColor] = useState('');
    const [lastPct, setLastPct] = useState(0);
    const headingRef = useRef(null);
    const hoverStartRef = useRef(null);

    const handleHeadingMouseEnter = () => {
        setIsCycling(true);
        setLastColor('');
        hoverStartRef.current = Date.now();
        if (headingRef.current) {
            const duration = 10;
            headingRef.current.style.animationDelay = `${-lastPct * duration}s`;
        }
    };

    const handleHeadingMouseLeave = () => {
        setIsCycling(false);
        if (hoverStartRef.current) {
            const elapsed = (Date.now() - hoverStartRef.current) / 1000;
            const duration = 10;
            const pct = ((elapsed % duration) / duration + lastPct) % 1;
            const stops = isDarkMode() ? colorStopsDark : colorStopsLight;
            const color = getInterpolatedColorAtPercent(pct, stops);
            setLastColor(color);
            setLastPct(pct);
            if (headingRef.current) {
                headingRef.current.style.animationDelay = '';
            }
        }
    };

    useEffect(() => {
        document.title = t('pageTitles.home');
        console.log(t('plane'));
    }, [t]);

    // The site's own line ("I'm …" / "ನಾನು …", editable in the CMS) stands in for its
    // language's entry, and the cycle starts there.
    const intro = homeContent?.intro || t('homeIntro') || '';
    const introSpace = intro.indexOf(' ');
    const homeIdx = Math.max(0, NAME_CYCLE.findIndex(e => e.lang === language));
    const [scriptIdx, setScriptIdx] = useState(homeIdx);
    useEffect(() => setScriptIdx(homeIdx), [homeIdx, intro]);
    const shown = scriptIdx === homeIdx
        ? {...NAME_CYCLE[homeIdx], lead: introSpace >= 0 ? intro.slice(0, introSpace + 1) : '', name: introSpace >= 0 ? intro.slice(introSpace + 1) : intro, trail: ''}
        : NAME_CYCLE[scriptIdx];
    const nextScript = () => setScriptIdx(i => (i + 1) % NAME_CYCLE.length);

    const featuredProjectCards = projects.filter(project => Boolean(project.featured));
    const featuredExperienceCards = experiences.filter(exp => Boolean(exp.featured));

    const skills = homeContent?.skills || [];

    // Newest first, whichever section of the Collections page they are from
    const featuredPicks = (rawContent.now?.sections || [])
        .flatMap((s) => (s.items || []).filter((item) => item.featured).map((item) => ({...item, id: `${s.id}-${item.id}`, kind: s.title})))
        .sort(byDateDesc);
    const latestUpdates = [...(rawContent.updates?.items || [])].sort(byDateDesc).slice(0, LATEST_UPDATES);

    return (
        <div id="app-root">
            <SideNav/>

            <main className={loading ? 'is-loading' : ''}>
                <div id="home">
                    <h1
                        id="home-heading"
                        ref={headingRef}
                        className={isCycling ? 'cycle-animating' : ''}
                        style={lastColor ? {color: lastColor} : {}}
                        onMouseEnter={handleHeadingMouseEnter}
                        onMouseLeave={handleHeadingMouseLeave}
                    >
                        {homeContent?.title || t('homeTitle')}
                    </h1>
                    <div id="home-info">
                        <p className="home-text" lang={shown.lang} dir={shown.dir || 'ltr'}>
                            <span
                                key={scriptIdx}
                                className="home-name-cycle"
                                role="button"
                                tabIndex={0}
                                onClick={nextScript}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        nextScript();
                                    }
                                }}
                            >
                                {shown.lead}{shown.name}{shown.trail}
                            </span>
                        </p>
                        <p className="home-text">{homeContent?.subtitle || t('homeSubtitle')}</p>
                        <p className="home-text-sub">{homeContent?.description || t('homeDescription')}</p>
                    </div>
                </div>

                {featuredProjectCards.length > 0 && (
                    <div id="featured-projects">
                        <div className="featured-section-header">
                            <h2 className="featured-section-heading">{t('featuredProjectsTitle')}</h2>
                            <h2 className="featured-section-subheading">
                                <Link to="/projects" className="nav-link featured-section-link">
                                    {t('featuredProjectsSubTitle')}
                                </Link>
                            </h2>
                        </div>
                        <div className="project-line">
                            {featuredProjectCards.map((item, idx) => (
                                <ProjectCard
                                    key={item.id || idx}
                                    title={item.title}
                                    subtitle={item.featured ? t('featuredProjectsTitle') : null}
                                    image={getImage(item.image)}
                                    description={item.description}
                                    link={item.link}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {featuredExperienceCards.length > 0 && (
                    <div id="experience">
                        <div className="featured-section-header">
                            <h2 className="featured-section-heading">{t('featuredExperienceTitle')}</h2>
                            <h2 className="featured-section-subheading">
                                <Link to="/experience" className="nav-link featured-section-link">
                                    {t('featuredExperienceSubTitle')}
                                </Link>
                            </h2>
                        </div>
                        <div className="experience-line">
                            {chunkArray(featuredExperienceCards, 2).map((row, rowIdx) => (
                                <div
                                    className="experience-row"
                                    key={rowIdx}
                                >
                                    {row.map((item, idx) => (
                                        <ExperienceCard
                                            key={item.id || idx}
                                            title={item.title}
                                            subtitle={item.featured ? t('featuredExperienceTitle') : null}
                                            company={item.company}
                                            duration={item.duration}
                                            description={item.description}
                                            notes={item.notes}
                                        />
                                    ))}
                                    {row.length === 1 && (
                                        <div className="experience-info experience-info-spacer" style={{visibility: 'hidden'}} />
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {skills.length > 0 && (
                    <div id="skill-div">
                        <h2 id="skill-heading">{homeContent?.skillsTitle || t('skillsTitle')}</h2>
                        <div className="skill-line">
                            {skills.map((skill, idx) => (
                                <p key={skill.id || idx} className="skill-info">{skill.name}</p>
                            ))}
                        </div>
                    </div>
                )}

                {featuredPicks.length > 0 && (
                    <div id="featured-collections">
                        <div className="featured-section-header">
                            <h2 className="featured-section-heading">{t('featuredCollectionsTitle')}</h2>
                            <h2 className="featured-section-subheading">
                                <Link to="/collections/now" className="nav-link featured-section-link">
                                    {t('featuredCollectionsSubTitle')}
                                </Link>
                            </h2>
                        </div>
                        <ul className="home-picks">
                            {featuredPicks.map((item) => (
                                <li key={item.id} className="now-item">
                                    <span className="now-entry-kind">{pick(item.kind, language)}</span>
                                    <span className="now-item-text"><ItemText item={item}/></span>
                                    <ItemNote item={item}/>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {latestUpdates.length > 0 && (
                    <div id="latest-updates">
                        <div className="featured-section-header">
                            <h2 className="featured-section-heading">{t('latestUpdatesTitle')}</h2>
                            <h2 className="featured-section-subheading">
                                <Link to="/updates" className="nav-link featured-section-link">
                                    {t('latestUpdatesSubTitle')}
                                </Link>
                            </h2>
                        </div>
                        <ol className="now-month-list">
                            {latestUpdates.map((item) => <TimelineEntry key={item.id} item={item} withYear/>)}
                        </ol>
                    </div>
                )}

                {/* After the parts above it, so that it doesn't move when they arrive */}
                {!loading && <About showOnMainPage={true}/>}
            </main>
            <Footer/>
        </div>
    );
};

export default Home;
