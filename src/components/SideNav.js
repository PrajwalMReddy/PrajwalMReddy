import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useContent } from '../utils/ContentContext';
import { useAuth } from '../utils/AuthContext';
import SiteLink from './SiteLink';

const SideNav = () => {
    const { t } = useContent();
    const { authenticated } = useAuth();
    const [isOpen, setIsOpen] = useState(false);

    const toggleMenu = () => {
        setIsOpen(!isOpen);
    };

    return (<>
        <button
            className="hamburger-menu"
            onClick={toggleMenu}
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
                {authenticated && (
                    <li className="nav-element">
                        <SiteLink
                            as={NavLink}
                            to="/admin"
                            className="nav-link"
                            onClick={() => setIsOpen(false)}
                        >
                            {t('navAdmin')}
                        </SiteLink>
                    </li>
                )}
            </ul>
        </nav>
        {isOpen && <div className="overlay" onClick={toggleMenu}></div>}
    </>);
};

export default SideNav;

