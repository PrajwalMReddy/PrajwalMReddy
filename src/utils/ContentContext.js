import { readSharedSetting, writeSharedSetting } from './sharedSettings';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { translations, SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE, tStatic, reportMissingTranslation, getActiveLanguage } from '../locales';

const ContentContext = createContext();

export const NUMERAL_SYSTEMS = {
    kn: ['೦', '೧', '೨', '೩', '೪', '೫', '೬', '೭', '೮', '೯'],
};

export const formatNumber = (value, lang = getActiveLanguage()) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    const digits = NUMERAL_SYSTEMS[lang];
    if (digits) {
        return str.replace(/[0-9]/g, (digit) => digits[Number(digit)] || digit);
    }
    return str;
};

export const MONTH_REGISTRY = {
    en: {
        short: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        long: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    },
    kn: {
        short: ['ಜನ', 'ಫೆಬ್ರ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿ', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗ', 'ಸೆಪ್ಟೆಂ', 'ಅಕ್ಟೋ', 'ನವೆಂ', 'ಡಿಸೆಂ'],
        long: ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'],
    },
};

export const formatDate = (val, lang = getActiveLanguage(), options = {}) => {
    if (!val) return '';
    let d;
    if (val instanceof Date) {
        d = val;
    } else {
        const str = String(val).trim();
        if (!str) return '';
        const matchDay = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
        const matchMonth = str.match(/^(\d{4})-(\d{2})$/);
        if (matchDay) {
            d = new Date(Number(matchDay[1]), Number(matchDay[2]) - 1, Number(matchDay[3]));
        } else if (matchMonth) {
            d = new Date(Number(matchMonth[1]), Number(matchMonth[2]) - 1, 1);
        } else {
            d = new Date(str);
        }
    }
    if (!d || Number.isNaN(d.getTime())) {
        return formatNumber(String(val), lang);
    }

    const monthIdx = d.getMonth();
    const day = d.getDate();
    const year = d.getFullYear();

    const monthFormat = options?.month || 'short';
    const isLong = monthFormat === 'long';
    const includeDay = options?.day !== false;
    const includeYear = options?.year !== false;

    const langMonths = MONTH_REGISTRY[lang] || MONTH_REGISTRY[getActiveLanguage()];
    const monthName = isLong ? langMonths.long[monthIdx] : langMonths.short[monthIdx];
    const dayStr = formatNumber(day, lang);
    const yearStr = formatNumber(year, lang);

    if (includeDay && includeYear) {
        return `${monthName} ${dayStr}, ${yearStr}`;
    }
    if (includeDay && !includeYear) {
        return `${monthName} ${dayStr}`;
    }
    if (!includeDay && includeYear) {
        return `${monthName} ${yearStr}`;
    }
    return monthName;
};

export const MERIDIEM_REGISTRY = {
    en: { am: 'AM', pm: 'PM' },
    kn: { am: 'ಪೂರ್ವಾಹ್ನ', pm: 'ಅಪರಾಹ್ನ' },
};

/**
 * Formats a time of day in the active language (12-hour clock, localized
 * meridiem and numerals). Pass `timeZone` to show the time in that zone, and
 * `minutes: false` for hour-only labels such as "9 AM".
 */
export const formatTime = (val, lang = getActiveLanguage(), options = {}) => {
    if (val === null || val === undefined || val === '') return '';
    let hour;
    let minute;
    if (typeof val === 'number' && val >= 0 && val < 24 && Number.isInteger(val)) {
        hour = val;
        minute = 0;
    } else {
        const d = val instanceof Date ? val : new Date(val);
        if (Number.isNaN(d.getTime())) return '';
        if (options.timeZone) {
            const parts = new Intl.DateTimeFormat('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hourCycle: 'h23',
                timeZone: options.timeZone,
            }).formatToParts(d);
            hour = Number(parts.find((p) => p.type === 'hour')?.value || 0) % 24;
            minute = Number(parts.find((p) => p.type === 'minute')?.value || 0);
        } else {
            hour = d.getHours();
            minute = d.getMinutes();
        }
    }

    const meridiems = MERIDIEM_REGISTRY[lang] || MERIDIEM_REGISTRY[getActiveLanguage()];
    const meridiem = hour >= 12 ? meridiems.pm : meridiems.am;
    const h12 = hour % 12 || 12;
    const clock = options.minutes === false ? `${h12}` : `${h12}:${String(minute).padStart(2, '0')}`;
    return formatNumber(`${clock} ${meridiem}`, lang);
};

const normalizeEscapedNewlines = (value) => {
    if (typeof value === 'string') {
        return value.replace(/\\n/g, '\n');
    }
    if (Array.isArray(value)) {
        return value.map(normalizeEscapedNewlines);
    }
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [k, normalizeEscapedNewlines(v)])
        );
    }
    return value;
};

const resolveLocalizedField = (field, lang = DEFAULT_LANGUAGE) => {
    if (!field) return '';
    if (typeof field === 'string') return field;
    return (
        field[lang] ||
        field[DEFAULT_LANGUAGE] ||
        Object.values(field).find((v) => typeof v === 'string' && v.trim() !== '') ||
        ''
    );
};

const readStoredDarkMode = () => {
    if (typeof window === 'undefined') return false;
    try {
        const stored = window.localStorage.getItem('darkMode');
        if (stored !== null) return stored === 'true';
        return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch {
        return false;
    }
};

const applyDarkModeClass = (enabled) => {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('dark-mode', Boolean(enabled));
};

export const ContentProvider = ({ children }) => {
    const [language, setLanguage] = useState(() => {
        if (typeof window !== 'undefined' && window.localStorage) {
            const saved = localStorage.getItem('language');
            if (saved && translations[saved]) return saved;
        }
        return DEFAULT_LANGUAGE;
    });

    const [darkMode, setDarkModeState] = useState(() => readStoredDarkMode());

    // The device's light/dark setting is the default; a visitor's own choice is remembered.
    const setDarkMode = useCallback((next) => {
        setDarkModeState((prev) => {
            const value = Boolean(typeof next === 'function' ? next(prev) : next);
            try {
                localStorage.setItem('darkMode', String(value));
                writeSharedSetting('darkMode', String(value));
            } catch {
                /* ignore */
            }
            return value;
        });
    }, []);

    const [rawContent, setRawContent] = useState({
        home: null,
        about: null,
        projects: { sections: [], projects: [] },
        experiences: { sections: [], experiences: [] },
        photos: [],
        quotes: [],
        now: null,
        updates: null,
    });

    const [loading, setLoading] = useState(true);

    const loadAllContent = useCallback(async () => {
        try {
            const fetchType = async (type) => {
                try {
                    // The page itself has already asked for the first load (public/index.html)
                    const asked = window.__firstContent?.[type];
                    if (asked) delete window.__firstContent[type];
                    const apiRes = await (asked || fetch(`/api/cms/content?type=${type}&_t=${Date.now()}`));
                    if (apiRes.ok) {
                        return await apiRes.json();
                    }
                } catch (fetchErr) {
                    console.warn((tStatic('logs.contentFetchError', undefined) || '').replace('{type}', type), fetchErr);
                }
                return null;
            };

            const [projData, expData, photoData, quotesData, homeData, aboutData, nowData, updatesData] = await Promise.all([
                fetchType('projects'),
                fetchType('experiences'),
                fetchType('photography'),
                fetchType('quotes'),
                fetchType('home'),
                fetchType('about'),
                fetchType('now'),
                fetchType('updates'),
            ]);

            const newContent = {
                home: homeData,
                about: aboutData,
                now: nowData,
                updates: updatesData,
                projects: { sections: [], projects: [] },
                experiences: { sections: [], experiences: [] },
                photos: [],
                quotes: [],
            };

            if (projData) {
                newContent.projects = {
                    sections: Array.isArray(projData.sections) ? projData.sections : [],
                    projects: Array.isArray(projData.projects) ? projData.projects : [],
                };
            }

            if (expData) {
                newContent.experiences = {
                    sections: Array.isArray(expData.sections) ? expData.sections : [],
                    experiences: Array.isArray(expData.experiences) ? expData.experiences : [],
                };
            }

            if (Array.isArray(photoData)) {
                newContent.photos = photoData;
            }

            if (Array.isArray(quotesData)) {
                newContent.quotes = quotesData;
            }

            setRawContent(newContent);
        } catch (err) {
            console.warn(tStatic('logs.contentDynamicError', undefined), err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAllContent();

        const handleUpdate = () => loadAllContent();
        window.addEventListener('cms-content-updated', handleUpdate);
        return () => window.removeEventListener('cms-content-updated', handleUpdate);
    }, [loadAllContent]);

    useEffect(() => {
        localStorage.setItem('language', language);
        writeSharedSetting('language', language);
        if (typeof document !== 'undefined') {
            document.documentElement.lang = translations[language] ? language : DEFAULT_LANGUAGE;
        }
    }, [language]);

    useEffect(() => {
        applyDarkModeClass(darkMode);
    }, [darkMode]);

    // The other host (www or admin) may have changed the theme or language while this tab was in
    // the background. The first visit also shares a theme chosen before the cookie existed.
    useEffect(() => {
        try {
            const chosen = localStorage.getItem('darkMode');
            if (chosen !== null && readSharedSetting('darkMode') === null) writeSharedSetting('darkMode', chosen);
        } catch {
            /* ignore */
        }
        const onVisible = () => {
            if (document.visibilityState !== 'visible') return;
            const sharedLanguage = readSharedSetting('language');
            if (sharedLanguage && translations[sharedLanguage]) setLanguage(sharedLanguage);
            const sharedDark = readSharedSetting('darkMode');
            if (sharedDark !== null) {
                try {
                    localStorage.setItem('darkMode', sharedDark);
                } catch {
                    /* ignore */
                }
                setDarkModeState(sharedDark === 'true');
            }
        };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onVisible);
        return () => {
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', onVisible);
        };
    }, []);

    // Until the visitor picks a mode, follow the device when it switches.
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined;
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = (event) => {
            try {
                if (localStorage.getItem('darkMode') !== null) return;
            } catch {
                /* ignore */
            }
            setDarkModeState(event.matches);
        };
        query.addEventListener?.('change', onChange);
        return () => query.removeEventListener?.('change', onChange);
    }, []);

    const toggleLanguage = (targetLang) => {
        if (targetLang && SUPPORTED_LANGUAGES.includes(targetLang)) {
            setLanguage(targetLang);
            return;
        }
        setLanguage((prev) => {
            const currentIdx = SUPPORTED_LANGUAGES.indexOf(prev);
            const nextIdx = (currentIdx + 1) % (SUPPORTED_LANGUAGES.length || 1);
            return SUPPORTED_LANGUAGES[nextIdx] || DEFAULT_LANGUAGE;
        });
    };

    // Pre-localized collections resolved for active language (content comes only from the CMS)
    const activeHome = rawContent.home || {};
    const homeContent = {
        title: resolveLocalizedField(activeHome.title, language),
        intro: resolveLocalizedField(activeHome.intro, language),
        subtitle: resolveLocalizedField(activeHome.subtitle, language),
        description: resolveLocalizedField(activeHome.description, language),
        skillsTitle: resolveLocalizedField(activeHome.skillsTitle, language),
        skills: (activeHome.skills || []).map((s) => ({
            id: s.id,
            name: resolveLocalizedField(s.name, language),
        })),
    };

    const activeAbout = rawContent.about || {};
    const aboutContent = {
        heading: resolveLocalizedField(activeAbout.heading, language),
        homeHeading: resolveLocalizedField(activeAbout.homeHeading, language),
        intro: resolveLocalizedField(activeAbout.intro, language),
        subheading: resolveLocalizedField(activeAbout.subheading, language),
        notice: resolveLocalizedField(activeAbout.notice, language),
        photo: activeAbout.photo || '',
        location: resolveLocalizedField(activeAbout.location, language),
        timeZone: activeAbout.timeZone || '',
        links: (activeAbout.links || []).map((l) => ({
            id: l.id,
            label: resolveLocalizedField(l.label, language),
            text: resolveLocalizedField(l.text, language),
            url: l.url || '',
            isLink: l.isLink !== false && Boolean(l.url),
            isInternal: Boolean(l.isInternal),
            showOnHome: l.showOnHome !== false,
        })),
    };

    const getNestedTranslation = (langCode, keyPath) => {
        const langDict = translations[langCode] || {};
        return keyPath.split('.').reduce((obj, k) => (obj && obj[k] !== undefined ? obj[k] : undefined), langDict);
    };

    // UI translation helper with token interpolation. There are no default strings:
    // the second argument is only ever a params object, and a missing key renders as the key.
    const t = (key, params) => {
        const actualParams = params && typeof params === 'object' && !Array.isArray(params) ? params : undefined;

        const interpolate = (val) => {
            if (typeof val !== 'string' || !actualParams || typeof actualParams !== 'object') {
                return val;
            }
            let res = val;
            Object.entries(actualParams).forEach(([k, v]) => {
                const replacement = v !== undefined && v !== null ? String(v) : '';
                res = res.split(`{${k}}`).join(replacement);
            });
            return res;
        };

        // CMS home & about content overrides the matching locale keys when it is filled in
        const cmsOverrides = {
            homeTitle: homeContent.title,
            homeIntro: homeContent.intro,
            homeSubtitle: homeContent.subtitle,
            homeDescription: homeContent.description,
            skillsTitle: homeContent.skillsTitle,
            contactHeading: aboutContent.heading,
            contactHeadingHome: aboutContent.homeHeading,
            contactIntro: aboutContent.intro,
            contactSubheading: aboutContent.subheading,
            contactNotice: aboutContent.notice,
        };
        if (cmsOverrides[key]) return interpolate(cmsOverrides[key]);

        const translatedValue = getNestedTranslation(language, key);

        // Languages are co-equal: a missing key is never filled in from another language.
        if (translatedValue === undefined) {
            reportMissingTranslation(language, key);
            return interpolate(key);
        }

        return interpolate(normalizeEscapedNewlines(translatedValue));
    };

    const projects = (rawContent.projects.projects || []).map((p) => ({
        id: p.id || '',
        title: resolveLocalizedField(p.title, language),
        description: resolveLocalizedField(p.description, language),
        link: p.link || '',
        image: p.image || '',
        featured: Boolean(p.featured),
        section: p.section || 'programming',
    }));

    const projectSections = (rawContent.projects.sections || []).map((s) => ({
        id: s.id,
        title: resolveLocalizedField(s.title, language) || s.id,
    }));

    const experiences = (rawContent.experiences.experiences || []).map((e) => ({
        id: e.id || '',
        title: resolveLocalizedField(e.title, language),
        company: resolveLocalizedField(e.company, language),
        duration: resolveLocalizedField(e.duration, language),
        description: resolveLocalizedField(e.description, language),
        notes: e.notes || { label: '', text: '' },
        featured: Boolean(e.featured),
        section: e.section || 'professional',
    }));

    const experienceSections = (rawContent.experiences.sections || []).map((s) => ({
        id: s.id,
        title: resolveLocalizedField(s.title, language) || s.id,
    }));

    const photos = (rawContent.photos || []).map((photo) => ({
        id: photo.id || photo.filename?.replace(/\.[^/.]+$/, '') || '',
        filename: photo.filename,
        title: resolveLocalizedField(photo.title, language),
        date: resolveLocalizedField(photo.date, language),
        location: {
            place: resolveLocalizedField(photo.location?.place, language),
            lat: photo.location?.lat ?? null,
            lng: photo.location?.lng ?? null,
        },
    }));

    const activeQuotes = (rawContent.quotes || [])
        .filter((q) => (q.language || DEFAULT_LANGUAGE) === language)
        .map((q) => {
            const text = resolveLocalizedField(q.text, language);
            const author = resolveLocalizedField(q.author, language);
            if (text && author) {
                const cleanAuthor = author.replace(/^[—–-]\s*/, '');
                return `${text}\n— ${cleanAuthor}`;
            }
            return text || '';
        })
        .filter(Boolean);

    const fallbackQuotes = (rawContent.quotes || [])
        .map((q) => {
            const text = resolveLocalizedField(q.text, language);
            const author = resolveLocalizedField(q.author, language);
            if (text && author) {
                const cleanAuthor = author.replace(/^[—–-]\s*/, '');
                return `${text}\n— ${cleanAuthor}`;
            }
            return text || '';
        })
        .filter(Boolean);

    const quotes = activeQuotes.length > 0 ? activeQuotes : fallbackQuotes;

    // Backwards compatibility helper for existing tArray calls
    const tArray = (key, fallback = []) => {
        if (key === 'projectCards') return projects;
        if (key === 'projectSections') return projectSections;
        if (key === 'experienceCards') return experiences;
        if (key === 'experienceSections') return experienceSections;
        const val = t(key);
        return Array.isArray(val) ? val : fallback;
    };

    const formatNumberBound = useCallback(
        (val, overrideLang) => formatNumber(val, overrideLang || language),
        [language]
    );

    const formatDateBound = useCallback(
        (val, options, overrideLang) => formatDate(val, overrideLang || language, options),
        [language]
    );

    const formatTimeBound = useCallback(
        (val, options, overrideLang) => formatTime(val, overrideLang || language, options),
        [language]
    );

    const value = {
        language,
        setLanguage,
        toggleLanguage,
        darkMode,
        setDarkMode,
        supportedLanguages: SUPPORTED_LANGUAGES,
        defaultLanguage: DEFAULT_LANGUAGE,
        t,
        tArray,
        formatNumber: formatNumberBound,
        formatDate: formatDateBound,
        formatTime: formatTimeBound,
        homeContent,
        aboutContent,
        rawContent,
        projects,
        projectSections,
        experiences,
        experienceSections,
        photos,
        quotes,
        loading,
        reloadContent: loadAllContent,
    };

    return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
};

export const useContent = () => {
    const context = useContext(ContentContext);
    if (!context) {
        throw new Error('useContent must be used within a ContentProvider');
    }
    return context;
};

export { tStatic, getActiveLanguage, SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from '../locales';
