import { formatDate } from './ContentContext';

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
