import React from 'react';
import {Link} from 'react-router-dom';
import {useContent} from '../utils/ContentContext';

const About = ({showOnMainPage = false}) => {
    const {t, aboutContent} = useContent();

    const heading = showOnMainPage
        ? (aboutContent?.homeHeading || t('contactHeadingHome'))
        : (aboutContent?.heading || t('contactHeading'));
    const intro = aboutContent?.intro || t('contactIntro');
    const subheading = aboutContent?.subheading || t('contactSubheading');
    const notice = aboutContent?.notice || t('contactNotice');

    const links = (aboutContent?.links || []).filter((item) => {
        if (showOnMainPage) {
            return item.showOnHome;
        }
        return true;
    });

    return (
        <div id="contact-section">
            {showOnMainPage ? (
                <h2 className="section-heading">{heading}</h2>
            ) : (
                <>
                    <h1 id="contact-heading">{heading}</h1>
                    {intro && intro.trim() ? (
                        <p id="intro" className="contact-intro">{intro}</p>
                    ) : null}
                    {subheading && (
                        <h2 id="subheading" className="contact-subheading">{subheading}</h2>
                    )}
                </>
            )}

            {showOnMainPage ? (
                <ul id="contact-list">
                    {links.map((linkItem, idx) => (
                        <li key={linkItem.id || idx} className="contact-element">
                            {linkItem.label && <span>{linkItem.label}</span>}
                            {linkItem.isLink && linkItem.url ? (
                                linkItem.isInternal ? (
                                    <Link to={linkItem.url} className="contact-link">
                                        {linkItem.text || linkItem.url}
                                    </Link>
                                ) : (
                                    <a
                                        className="contact-link"
                                        href={linkItem.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {linkItem.text || linkItem.url}
                                    </a>
                                )
                            ) : (
                                <span>{linkItem.text}</span>
                            )}
                        </li>
                    ))}
                </ul>
            ) : (
                // About page: each link is a row of a quiet list, the label on the left and the value on the right.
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
                                    <a
                                        className="contact-card-inner contact-card-link"
                                        href={linkItem.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {body}
                                    </a>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            {notice && <p id="notice" className="contact-notice">{notice}</p>}
        </div>
    );
};

export default About;
