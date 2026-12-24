import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import Settings from './Settings';
import NotFound from './NotFound';
import { useContent } from '../utils/ContentContext';
import {
    APP_STORE, BASE, CLIPPINGS, FELICITATION, FLYER, FLYER_PREVIEW, GALLERY, IMAGES, INTERVIEW, LETTERS, PLAY_STORE, PRESS, TESTIMONIALS,
} from '../data/kannadadisco';
import { PRIVACY, TERMS } from '../data/kannadadiscoLegal';
import './KannadaDisco.css';

// The words of these pages live under "kannadadisco" in the locales.
const useText = () => {
    const { t } = useContent();
    return (key, params) => t(`kannadadisco.${key}`, params);
};

/** An image that opens larger, over the page, when chosen. */
const ZoomImage = ({ image, alt }) => {
    const k = useText();
    const dialog = useRef(null);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (open) dialog.current.showModal();
    }, [open]);

    return (
        <>
            <button type="button" className="kd-zoom" aria-label={k('openImage', { name: alt })} onClick={() => setOpen(true)}>
                <img {...image} alt={alt} loading="lazy" />
            </button>
            {open && (
                <dialog
                    ref={dialog}
                    className="kd-dialog"
                    aria-label={alt}
                    onClose={() => setOpen(false)}
                    onClick={() => dialog.current.close()}
                >
                    <button type="button" className="kd-dialog-close" aria-label={k('closeImage')}>×</button>
                    <img src={image.src} alt={alt} />
                </dialog>
            )}
        </>
    );
};

const StoreLinks = () => {
    const k = useText();
    return (
        <div className="kd-stores">
            <a href={PLAY_STORE} target="_blank" rel="noopener noreferrer"><img {...IMAGES.googlePlay} alt={k('googlePlay')} /></a>
            <a href={APP_STORE} target="_blank" rel="noopener noreferrer"><img {...IMAGES.appStore} alt={k('appStore')} /></a>
        </div>
    );
};

const Hero = () => {
    const k = useText();
    return (
        <div className="kd-hero">
            <div>
                <h1>{k('heroTitle')}</h1>
                <p className="kd-lead">{k('heroText')}</p>
                <StoreLinks />
            </div>
            <img className="kd-phone" {...IMAGES.appHome} alt={k('appHomeAlt')} />
        </div>
    );
};

const HomePage = () => {
    const k = useText();
    return (
        <>
            <section className="kd-section">
                <p className="kd-label">{k('courseLabel')}</p>
                <h2>{k('courseTitle')}</h2>
                <p>{k('courseText')}</p>
                <ul className="kd-tiles">
                    {k('courseItems').map((item) => <li key={item}>{item}</li>)}
                </ul>
            </section>
            <section className="kd-section kd-panel kd-notify">
                <div>
                    <p className="kd-label">{k('notifyLabel')}</p>
                    <h2>{k('notifyTitle')}</h2>
                    <p>{k('notifyText')}</p>
                </div>
                {/* The app's card, with the word it opens on */}
                <div className="kd-word">
                    <p>{k('wordOfDay')}</p>
                    <p lang="kn">ನಮಸ್ಕಾರ</p>
                    <p lang="kn-Latn">namaskāra</p>
                    <p lang="en">hello</p>
                </div>
            </section>
            <section className="kd-section kd-benefits">
                {k('benefits').map(({ title, text }) => (
                    <div key={title}>
                        <h2>{title}</h2>
                        <p>{text}</p>
                    </div>
                ))}
            </section>
        </>
    );
};

const AboutPage = () => {
    const k = useText();
    const words = (part) => (
        <div>
            <p className="kd-label">{k(`about${part}Label`)}</p>
            <h2>{k(`about${part}Title`)}</h2>
            <p>{k(`about${part}Text`)}</p>
        </div>
    );
    return (
        <>
            <section className="kd-section kd-about">
                {words('Kannada')}
                <p className="kd-panel kd-script" lang="kn" aria-hidden="true">ಕನ್ನಡ</p>
            </section>
            <section className="kd-section kd-panel kd-about kd-about-app">
                {words('App')}
                <img className="kd-phone" {...IMAGES.appCourses} alt={k('appCoursesAlt')} loading="lazy" />
            </section>
        </>
    );
};

const TestimonialsPage = () => (
    <div className="kd-section kd-quotes">
        {TESTIMONIALS.map(({ name, lang, text }, i) => (
            <figure key={name} className={i === 0 ? 'kd-panel' : undefined}>
                <blockquote lang={lang}>{text}</blockquote>
                <figcaption>{name}</figcaption>
            </figure>
        ))}
    </div>
);

const ImageGroups = ({ groups, className }) => {
    const k = useText();
    const { formatNumber } = useContent();
    return groups.map(({ captionKey, photos }) => (
        <section className={`kd-section ${className}`} key={captionKey}>
            <h2>{k(captionKey)}</h2>
            <div className="kd-images">
                {photos.map((photo, i) => (
                    <ZoomImage
                        key={photo.src}
                        image={photo}
                        alt={k('photoAlt', { caption: k(captionKey), number: formatNumber(i + 1) })}
                    />
                ))}
            </div>
        </section>
    ));
};

const GalleryPage = () => {
    const k = useText();
    return (
        <>
            <ImageGroups groups={GALLERY} className="kd-row" />
            <div className="kd-section kd-pair">
                <section>
                    <ZoomImage image={FELICITATION} alt={k('galleryFelicitation')} />
                    <h2>{k('galleryFelicitation')}</h2>
                </section>
                <section>
                    <ZoomImage image={FLYER_PREVIEW} alt={k('flyerTitle')} />
                    <div>
                        <h2>{k('flyerTitle')}</h2>
                        <a className="kd-button" href={FLYER} download>{k('flyer')}</a>
                    </div>
                </section>
            </div>
        </>
    );
};

const CommendationsPage = () => <ImageGroups groups={LETTERS} className="kd-letters" />;

const MediaPage = () => {
    const k = useText();
    const { formatDate } = useContent();
    return (
        <>
            {PRESS.map(({ name, date, url, image, text }) => (
                <article className="kd-section kd-press" key={name}>
                    <div>
                        <h2><a href={url} target="_blank" rel="noopener noreferrer">{name}</a></h2>
                        <p className="kd-label"><time dateTime={date}>{formatDate(date)}</time></p>
                        {text.map((paragraph) => <p lang="en" key={paragraph}>{paragraph}</p>)}
                    </div>
                    <ZoomImage image={image} alt={name} />
                </article>
            ))}
            <section className="kd-section">
                <h2>{k('clippings')}</h2>
                <div className="kd-images">
                    {CLIPPINGS.map(({ name, date, image }) => (
                        <figure key={name}>
                            <ZoomImage image={image} alt={name} />
                            <figcaption>{name}, <time dateTime={date}>{formatDate(date)}</time></figcaption>
                        </figure>
                    ))}
                </div>
            </section>
            <section className="kd-section kd-panel">
                <h2>{k('interview')}</h2>
                <audio controls preload="none" src={INTERVIEW} aria-label={k('interview')} />
            </section>
        </>
    );
};

// There is no server behind this form: it opens the message in the visitor's own email app.
const ContactPage = () => {
    const k = useText();
    const onSubmit = (e) => {
        e.preventDefault();
        const { name, email, message } = Object.fromEntries(new FormData(e.currentTarget));
        const subject = encodeURIComponent(k('contactSubject', { name }));
        const body = encodeURIComponent(`${message}\n\n${name}\n${k('contactReply', { email })}`);
        window.location.href = `mailto:${['prajwalmsreddy', 'gmail.com'].join('@')}?subject=${subject}&body=${body}`;
    };
    return (
        <div className="kd-section kd-contact">
            <div>
                <p className="kd-lead">{k('contactText')}</p>
                <p>{k('contactDirect')}</p>
            </div>
            <form className="kd-form" onSubmit={onSubmit}>
                <label>{k('contactName')}<input name="name" autoComplete="name" required /></label>
                <label>{k('contactEmail')}<input name="email" type="email" autoComplete="email" required /></label>
                <label>{k('contactMessage')}<textarea name="message" rows="6" required /></label>
                <button type="submit" className="kd-button">{k('contactSend')}</button>
            </form>
        </div>
    );
};

// Words with bold parts and links in them (see src/data/kannadadiscoLegal.js)
const legalText = (text) => [].concat(text).map((part, i) => {
    if (part.strong) return <strong key={i}>{part.strong}</strong>;
    if (part.href?.startsWith('/')) return <Link key={i} to={part.href}>{part.text}</Link>;
    if (part.href) return <a key={i} href={part.href} target="_blank" rel="noopener noreferrer">{part.text}</a>;
    return part;
});

const LegalPage = ({ blocks }) => {
    const k = useText();
    return (
        <div className="kd-section">
            {k('englishOnly') && <p className="kd-label">{k('englishOnly')}</p>}
            <div className="kd-legal" lang="en">
                {blocks.map((block, i) => {
                    if (block.heading) return <h2 key={i}>{block.heading}</h2>;
                    if (!block.list) return <p key={i}>{legalText(block)}</p>;
                    return (
                        <ul key={i}>
                            {block.list.map((item, j) => <li key={j}>{legalText(item)}</li>)}
                        </ul>
                    );
                })}
            </div>
        </div>
    );
};
const PrivacyPage = () => <LegalPage blocks={PRIVACY} />;
const TermsPage = () => <LegalPage blocks={TERMS} />;

// Slugs are those of the old site, so an old address works with only its domain changed.
// `short` is the name in the header, where all the links share one line.
// `unlisted` pages have no link: they open only from their own address.
// Keep in step with STATIC_PAGES in lib/api-handlers/sitemap.js.
const PAGES = [
    { slug: '', label: 'navHome', Page: HomePage },
    { slug: 'about-us', label: 'navAbout', Page: AboutPage },
    { slug: 'testimonial', label: 'navTestimonials', Page: TestimonialsPage },
    { slug: 'photo-gallery', label: 'navGallery', short: 'navGalleryShort', Page: GalleryPage },
    { slug: 'media-coverage', label: 'navMedia', short: 'navMediaShort', Page: MediaPage },
    { slug: 'commendations-partnerships', label: 'navCommendations', Page: CommendationsPage, unlisted: true },
    { slug: 'contact-us', label: 'navContact', short: 'navContactShort', Page: ContactPage },
    { slug: 'privacy-policy', label: 'navPrivacy', Page: PrivacyPage, legal: true },
    { slug: 'terms-conditions', label: 'navTerms', Page: TermsPage, legal: true },
];

const PageLinks = ({ pages }) => {
    const k = useText();
    return pages.map(({ slug, label, short }) => (
        <NavLink key={slug} to={slug ? `${BASE}/${slug}` : BASE} end>{k(short || label)}</NavLink>
    ));
};

const KannadaDisco = () => {
    const k = useText();
    const { slug = '' } = useParams();
    const nav = useRef(null);
    const page = PAGES.find((p) => p.slug === slug);
    const title = page && (slug ? k('titleSuffix', { page: k(page.label) }) : k('titleHome'));

    useEffect(() => {
        if (title) document.title = title;
    }, [title]);

    useEffect(() => {
        window.scrollTo(0, 0);
        // On a phone the links are one row that scrolls sideways: bring this page's link into view.
        const active = nav.current?.querySelector('.active');
        if (active) nav.current.scrollLeft = active.offsetLeft - 20;
    }, [slug]);

    if (!page) return <NotFound />;
    const { Page, label } = page;

    return (
        // These pages have a header and footer of their own instead of the site's.
        <div id="app-root" className="kd-root">
            <div className="kd">
                <header className="kd-bar">
                    <Link className="kd-brand" to={BASE}><img {...IMAGES.logo} alt="" /><span>{k('name')}</span></Link>
                    <nav ref={nav} aria-label={k('navLabel')}><PageLinks pages={PAGES.filter((p) => !p.legal && !p.unlisted)} /></nav>
                </header>
                <div className="kd-top">
                    {/* On phones the header has room for the logo only, so the name is here */}
                    <p className="kd-name" aria-hidden="true">{k('name')}</p>
                    {slug ? <h1>{k(label)}</h1> : <Hero />}
                </div>
                <main className="kd-sheet"><Page /></main>
                <footer className="kd-foot">
                    {slug && <div className="kd-get"><h2>{k('heroTitle')}</h2><StoreLinks /></div>}
                    <div className="kd-foot-row">
                        <nav aria-label={`${k('navPrivacy')}, ${k('navTerms')}`}>
                            <PageLinks pages={PAGES.filter((p) => p.legal)} />
                        </nav>
                        <Settings />
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default KannadaDisco;
