import { MONTH_REGISTRY, formatDate } from './ContentContext';

/**
 * Dates in the CMS are chosen in a date field but stored as they are shown, such as "April 2, 2025".
 * These turn one into the other.
 */

const pad = (n) => String(n).padStart(2, '0');

const toIso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** What a date field takes (YYYY-MM-DD), or '' for a text that is not a whole date. Also takes "April 2nd, 2025". */
export const toDateInput = (text) => {
    const value = String(text || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
    const date = new Date(value.replace(/(\d)(st|nd|rd|th)\b/i, '$1'));
    return /\d{4}/.test(value) && !Number.isNaN(date.getTime()) ? toIso(date) : '';
};

/** The text stored for what a date field gives. */
export const fromDateInput = (value, language = 'en') => formatDate(value, language, { month: 'long' });

export const todayText = (language = 'en') => fromDateInput(toIso(new Date()), language);

/* From one month to another: "August 2024 – May 2026", or "May 2025 – Present" */

export const PRESENT = 'present';
const PRESENT_TEXT = { en: 'Present', kn: 'ಇಲ್ಲಿಯವರೆಗೆ' };
const SHORT_MONTHS = MONTH_REGISTRY.en.short.map((name) => name.toLowerCase());

const toMonth = (text = '') => {
    if (/^(present|now|current|ongoing)$/i.test(text.trim())) return PRESENT;
    const [, name, year] = /^([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/i.exec(text.trim()) || [];
    const index = name ? SHORT_MONTHS.indexOf(name.toLowerCase()) : -1;
    return index < 0 ? '' : `${year}-${pad(index + 1)}`;
};

/** The English text as { from, to }: YYYY-MM, PRESENT (only to) or ''. */
export const textToMonths = (text) => {
    const [from, to] = String(text || '').split(/[-–—]/);
    const start = toMonth(from);
    return start && start !== PRESENT ? { from: start, to: toMonth(to) } : { from: '', to: '' };
};

export const monthsToText = ({ from, to }) => {
    const inLanguage = (language) => [from, to]
        .filter(Boolean)
        .map((month) => (month === PRESENT ? PRESENT_TEXT[language] : formatDate(month, language, { month: 'long', day: false })))
        .join(' – ');
    return { en: inLanguage('en'), kn: inLanguage('kn') };
};
