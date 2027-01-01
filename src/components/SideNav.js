import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useContent } from '../utils/ContentContext';

const SideNav = () => {
    const { t } = useContent();
    const [isOpen, setIsOpen] = useState(false);

    const toggleMenu = () => {
        setIsOpen(!isOpen);
    };

    // On a phone the menu lies over the page, which must not scroll behind it
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
        document.documentElement.classList.add('menu-open');
        window.addEventListener('keydown', onKey);
        return () => {
            document.documentElement.classList.remove('menu-open');
            window.removeEventListener('keydown', onKey);
        };
    }, [isOpen]);

    return (<>
        <button
            type="button"
            className={`hamburger-menu${isOpen ? ' is-open' : ''}`}
            onClick={toggleMenu}
            aria-expanded={isOpen}
            aria-controls="nav-div"
            aria-label={t('toggleMenu')}
        >
            <span></span>
            <span></span>
            <span></span>
        </button>
        <nav id="nav-div" className={isOpen ? 'open' : ''}>
            <ul id="nav-list">
                <li id="nav-main">
                    <Link
                        to="/"
                        className="nav-link"
                        onClick={() => setIsOpen(false)}
                    >
                        {t('navName')}
                    </Link>
                </li>
                <li className="nav-element"><NavLink to="/projects" className="nav-link"
                    onClick={() => setIsOpen(false)}>{t('project')}</NavLink></li>
                {/*<li className="nav-element"><Link to="/experience" className="nav-link"
                                                  onClick={() => setIsOpen(false)}>{t('experience')}</Link></li>*/}
                <li className="nav-element"><NavLink to="/blog" className="nav-link"
                    onClick={() => setIsOpen(false)}>{t('blog')}</NavLink></li>
                <li className="nav-element"><NavLink to="/photography" className="nav-link"
                    onClick={() => setIsOpen(false)}>{t('photography')}</NavLink></li>
                <li className="nav-element"><NavLink to="/about" className="nav-link"
                    onClick={() => setIsOpen(false)}>{t('contact')}</NavLink></li>
            </ul>
        </nav>
    </>);
};

export default SideNav;

