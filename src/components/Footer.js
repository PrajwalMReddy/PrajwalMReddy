import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContent } from '../utils/ContentContext';
import { isOtherHost, siteHref } from '../utils/siteUrls';
import Settings from './Settings';

const Footer = () => {
    const { t } = useContent();
    const navigate = useNavigate();
    const tapCountRef = useRef(0);
    const tapTimerRef = useRef(null);

    const handleLogoClick = () => {
        tapCountRef.current += 1;
        if (tapCountRef.current === 1) {
            tapTimerRef.current = setTimeout(() => {
                tapCountRef.current = 0;
            }, 800);
        } else if (tapCountRef.current >= 3) {
            clearTimeout(tapTimerRef.current);
            tapCountRef.current = 0;
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
                try {
                    navigator.vibrate(60);
                } catch (_) {}
            }
            const loginHref = siteHref('/admin/login');
            if (isOtherHost(loginHref)) window.location.assign(loginHref);
            else navigate('/admin/login');
        }
    };

    return (
        <footer>
            <hr />
            <div className="footer-div">
                <img
                    className="footer-logo"
                    src="/hurricane.png"
                    alt={t('hurricaneLogoAlt')}
                    width="26"
                    height="26"
                    onClick={handleLogoClick}
                />
                <p className="footer-copyright">{t('copyright')}</p>
                <div id="footer-third">
                    <Settings />
                </div>
            </div>
        </footer>
    );
};

export default Footer;