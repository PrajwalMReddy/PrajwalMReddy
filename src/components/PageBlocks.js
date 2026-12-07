import React from 'react';
import {Link} from 'react-router-dom';
import {useContent} from '../utils/ContentContext';
import ProjectCard from './ProjectCard';
import ExperienceCard from './ExperienceCard';
import HeroBlock from './blocks/HeroBlock';
import {chunkArray, getImage} from '../utils/componentUtils';

/* Blocks a page layout is made of (see src/utils/pageLayout.js). Each keeps the ids and
   classes its section had before layouts, so the site's styles still apply. */

const FeaturedProjectsBlock = () => {
    const {t, projects} = useContent();
    const featured = projects.filter(project => Boolean(project.featured));
    if (featured.length === 0) return null;
    return (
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
                {featured.map((item, idx) => (
                    <ProjectCard
                        key={item.id || idx}
                        title={item.title}
                        subtitle={t('featuredProjectsTitle')}
                        image={getImage(item.image)}
                        description={item.description}
                        link={item.link}
                    />
                ))}
            </div>
        </div>
    );
};

const FeaturedExperienceBlock = ({half}) => {
    const {t, experiences} = useContent();
    const featured = experiences.filter(exp => Boolean(exp.featured));
    if (featured.length === 0) return null;
    // Two cards a row on a full-width block; one a row when the block is half width.
    const perRow = half ? 1 : 2;
    return (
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
                {chunkArray(featured, perRow).map((row, rowIdx) => (
                    <div className="experience-row" key={rowIdx}>
                        {row.map((item, idx) => (
                            <ExperienceCard
                                key={item.id || idx}
                                title={item.title}
                                subtitle={t('featuredExperienceTitle')}
                                company={item.company}
                                duration={item.duration}
                                description={item.description}
                                notes={item.notes}
                            />
                        ))}
                        {row.length < perRow && (
                            <div className="experience-info experience-info-spacer" style={{visibility: 'hidden'}}/>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

const SkillsBlock = () => {
    const {t, homeContent} = useContent();
    const skills = homeContent?.skills || [];
    if (skills.length === 0) return null;
    return (
        <div id="skill-div">
            <h2 id="skill-heading">{homeContent?.skillsTitle || t('skillsTitle')}</h2>
            <div className="skill-line">
                {skills.map((skill, idx) => (
                    <p key={skill.id || idx} className="skill-info">{skill.name}</p>
                ))}
            </div>
        </div>
    );
};

const AboutIntroBlock = () => {
    const {t, aboutContent} = useContent();
    const heading = aboutContent?.heading || t('contactHeading');
    const intro = aboutContent?.intro || t('contactIntro');
    return (
        <>
            <h1 id="contact-heading">{heading}</h1>
            {intro && intro.trim() ? <p id="intro" className="contact-intro">{intro}</p> : null}
        </>
    );
};

const NoticeBlock = () => {
    const {t, aboutContent} = useContent();
    const notice = aboutContent?.notice || t('contactNotice');
    return notice ? <p id="notice" className="contact-notice">{notice}</p> : null;
};

// Compact: the links marked for the home page, one line each, under the home heading.
const CompactLinks = ({links, heading}) => (
    <div id="contact-section">
        <h2 className="section-heading">{heading}</h2>
        <ul id="contact-list">
            {links.map((linkItem, idx) => (
                <li key={linkItem.id || idx} className="contact-element">
                    {linkItem.label && <span>{linkItem.label}</span>}
                    {linkItem.isLink && linkItem.url ? (
                        linkItem.isInternal ? (
                            <Link to={linkItem.url} className="contact-link">{linkItem.text || linkItem.url}</Link>
                        ) : (
                            <a className="contact-link" href={linkItem.url} target="_blank" rel="noopener noreferrer">
                                {linkItem.text || linkItem.url}
                            </a>
                        )
                    ) : (
                        <span>{linkItem.text}</span>
                    )}
                </li>
            ))}
        </ul>
    </div>
);

// Rows: every link as a row of a quiet list, the label on the left and the value on the right.
const RowLinks = ({links, heading}) => (
    <div id="contact-section" className="contact-section-rows">
        {heading && <h2 id="subheading" className="contact-subheading">{heading}</h2>}
        <ul id="contact-list" className="contact-cards">
            {links.map((linkItem, idx) => {
                const caption = (linkItem.label || '').replace(/[:：]\s*$/, '').trim();
                const isLink = linkItem.isLink && linkItem.url;
                const body = (
                    <>
                        {caption && <span className="contact-card-label">{caption}</span>}
                        <span className="contact-card-value">{linkItem.text || linkItem.url}</span>
                        {isLink && (
                            <span className="contact-card-arrow" aria-hidden="true">
                                {linkItem.isInternal ? '→' : '↗'}
                            </span>
                        )}
                    </>
                );
                return (
                    <li key={linkItem.id || idx} className="contact-element contact-card">
                        {!isLink ? (
                            <div className="contact-card-inner">{body}</div>
                        ) : linkItem.isInternal ? (
                            <Link to={linkItem.url} className="contact-card-inner contact-card-link">{body}</Link>
                        ) : (
                            <a className="contact-card-inner contact-card-link" href={linkItem.url} target="_blank" rel="noopener noreferrer">
                                {body}
                            </a>
                        )}
                    </li>
                );
            })}
        </ul>
    </div>
);

const LinksBlock = ({block}) => {
    const {t, aboutContent} = useContent();
    const all = aboutContent?.links || [];
    if (block.style === 'rows') {
        return <RowLinks links={all} heading={aboutContent?.subheading || t('contactSubheading')}/>;
    }
    const links = all.filter(item => item.showOnHome);
    if (links.length === 0) return null;
    return <CompactLinks links={links} heading={aboutContent?.homeHeading || t('contactHeadingHome')}/>;
};

// Free text: an optional heading and paragraphs split on blank lines.
const TextBlock = ({block}) => {
    const heading = (block.heading || '').trim();
    const paragraphs = (block.body || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    if (!heading && paragraphs.length === 0) return null;
    return (
        <div className="text-block">
            {heading && <h2 className="section-heading">{heading}</h2>}
            {paragraphs.map((p, idx) => <p key={idx} className="text-block-body">{p}</p>)}
        </div>
    );
};

const renderBlock = (block) => {
    const half = block.width === 'half';
    switch (block.type) {
        case 'hero': return <HeroBlock/>;
        case 'featuredProjects': return <FeaturedProjectsBlock/>;
        case 'featuredExperience': return <FeaturedExperienceBlock half={half}/>;
        case 'skills': return <SkillsBlock/>;
        case 'aboutIntro': return <AboutIntroBlock/>;
        case 'links': return <LinksBlock block={block}/>;
        case 'notice': return <NoticeBlock/>;
        case 'text': return <TextBlock block={block}/>;
        default: return null;
    }
};

/** Renders a page's layout: blocks in order, half-width ones side by side on wide screens. */
const PageBlocks = ({layout, page}) => (
    <div className={`page-blocks page-blocks--${page}`}>
        {layout.filter(block => !block.hidden).map(block => {
            const content = renderBlock(block);
            if (!content) return null;
            const classes = [
                'page-block',
                `page-block--${block.type}`,
                block.width === 'half' ? 'page-block--half' : '',
                block.width === 'half' && block.side === 'right' ? 'page-block--right' : '',
            ].filter(Boolean).join(' ');
            return <section key={block.id} className={classes}>{content}</section>;
        })}
    </div>
);

export default PageBlocks;
