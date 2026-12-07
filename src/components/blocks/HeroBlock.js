import React, {useEffect, useRef, useState} from 'react';
import {useContent} from '../../utils/ContentContext';
import {colorStopsDark, colorStopsLight, getInterpolatedColorAtPercent, isDarkMode} from '../../utils/colorUtils';

// "I'm Prajwal Reddy" in other languages and scripts. Clicking the line steps through
// them in this order, whichever language the site is in.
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

const CYCLE_SECONDS = 10;

/** The greeting, the name line that cycles through scripts, the tagline and the bio. */
const HeroBlock = () => {
    const {t, homeContent, language} = useContent();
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
            headingRef.current.style.animationDelay = `${-lastPct * CYCLE_SECONDS}s`;
        }
    };

    const handleHeadingMouseLeave = () => {
        setIsCycling(false);
        if (hoverStartRef.current) {
            const elapsed = (Date.now() - hoverStartRef.current) / 1000;
            const pct = ((elapsed % CYCLE_SECONDS) / CYCLE_SECONDS + lastPct) % 1;
            const stops = isDarkMode() ? colorStopsDark : colorStopsLight;
            setLastColor(getInterpolatedColorAtPercent(pct, stops));
            setLastPct(pct);
            if (headingRef.current) {
                headingRef.current.style.animationDelay = '';
            }
        }
    };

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

    return (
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
    );
};

export default HeroBlock;
