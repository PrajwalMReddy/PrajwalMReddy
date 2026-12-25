import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {useContent} from '../utils/ContentContext';
import {getImage} from '../utils/componentUtils';

/** Photo, introduction, and place with its current time. Only what the CMS has is shown. */
const Introduction = ({text, photo, location, timeZone}) => {
    const {t, formatTime} = useContent();
    const [now, setNow] = useState(() => new Date());
    const [failedPhoto, setFailedPhoto] = useState('');

    useEffect(() => {
        if (!timeZone) return undefined;
        const timer = setInterval(() => setNow(new Date()), 15000);
        return () => clearInterval(timer);
    }, [timeZone]);

    let time = '';
    try {
        time = timeZone && formatTime(now, {timeZone});
    } catch {
        // A time zone this browser doesn't know
    }
    const place = [location, time && t('aboutTimeNow').replace('{time}', time)].filter(Boolean).join(' · ');
    const src = getImage(photo);
    const showPhoto = src && src !== failedPhoto;
    if (!text && !showPhoto && !place) return null;

    return (
        <div className="about-intro">
            {showPhoto && (
                <img className="about-photo" src={src} alt={t('aboutPhotoAlt')} onError={() => setFailedPhoto(src)}/>
            )}
            <div>
                {text && <p id="intro" className="contact-intro">{text}</p>}
                {place && <p className="about-place">{place}</p>}
            </div>
        </div>
    );
};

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
                    <Introduction
                        text={intro.trim()}
                        photo={aboutContent?.photo}
                        location={aboutContent?.location}
                        timeZone={aboutContent?.timeZone}
                    />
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
