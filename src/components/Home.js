import React, {useEffect, useRef, useState} from 'react';
import {useContent} from '../utils/ContentContext';
import SideNav from './SideNav';
import Footer from './Footer';
import ProjectCard from './ProjectCard';
import About from './About';
import {Link} from 'react-router-dom';
import {colorStopsDark, colorStopsLight, getInterpolatedColorAtPercent, isDarkMode} from '../utils/colorUtils';
import ExperienceCard from './ExperienceCard';
import {chunkArray, getImage} from '../utils/componentUtils';

// Your name in other scripts; clicking the name on the home page steps through them.
const NAME_SCRIPTS = [
    {text: 'ಪ್ರಜ್ವಲ ರೆಡ್ಡಿ', lang: 'kn'},
    {text: '[ˈprɐ.dʒʋəl ˈrɛ.ɖːi]', lang: 'und-fonipa'},
    {text: 'Prajwal Reddy', lang: 'en'},
    {text: 'ప్రజ్వల్ రెడ్డి', lang: 'te'},
    {text: 'प्रज्वल रेड्डी', lang: 'hi'},
    {text: 'பிரஜ்வல் ரெட்டி', lang: 'ta'},
    {text: 'പ്രജ്വൽ റെഡ്ഡി', lang: 'ml'},
    {text: 'ꦥꦿꦗ꧀ꦮꦭ ꦫꦺꦝ꧀ꦝꦶ', lang: 'jv'},
];

const Home = () => {
    const {t, projects, experiences, homeContent} = useContent();
    const [isCycling, setIsCycling] = useState(false);
    const [lastColor, setLastColor] = useState('');
    const [lastPct, setLastPct] = useState(0);
    const headingRef = useRef(null);
    const [scriptIdx, setScriptIdx] = useState(-1);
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

    // "I'm [name]" / "ನಾನು [name]": the part after the first space is the name.
    const intro = homeContent?.intro || t('homeIntro') || '';
    const introSpace = intro.indexOf(' ');
    const introLead = introSpace >= 0 ? intro.slice(0, introSpace + 1) : '';
    const introName = introSpace >= 0 ? intro.slice(introSpace + 1) : intro;
    const nameCycle = [{text: introName}, ...NAME_SCRIPTS.filter(s => s.text !== introName)];
    const shownName = scriptIdx < 0 ? nameCycle[0] : nameCycle[scriptIdx % nameCycle.length];
    useEffect(() => setScriptIdx(-1), [intro]);
    const nextScript = () => setScriptIdx(i => ((i < 0 ? 0 : i) + 1) % nameCycle.length);

    const featuredProjectCards = projects.filter(project => Boolean(project.featured));
    const featuredExperienceCards = experiences.filter(exp => Boolean(exp.featured));

    const skills = homeContent?.skills || [];
    const midSkills = Math.ceil(skills.length / 2);
    const skillRow1 = skills.slice(0, midSkills);
    const skillRow2 = skills.slice(midSkills);

    return (
        <div id="app-root">
            <SideNav/>

            <main>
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
                        <p className="home-text">
                            {introLead}
                            <span
                                key={scriptIdx}
                                className="home-name-cycle"
                                lang={shownName.lang}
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
                                {shownName.text}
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
                            {skillRow1.map((skill, idx) => (
                                <p key={skill.id || idx} className="skill-info">{skill.name}</p>
                            ))}
                        </div>
                        {skillRow2.length > 0 && (
                            <div className="skill-line">
                                {skillRow2.map((skill, idx) => (
                                    <p key={skill.id || idx} className="skill-info">{skill.name}</p>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                <About showOnMainPage={true}/>
            </main>
            <Footer/>
        </div>
    );
};

export default Home;
