import React from 'react';
import {useContent} from '../utils/ContentContext';

// Dated items of the Collections and Updates pages, newest first, grouped by month.
export const pick = (field, language) => {
    if (!field) return '';
    if (typeof field === 'string') return field;
    return field[language] || field.en || field.kn || '';
};

export const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

// Newest first; items without a date keep their place after the dated ones.
export const byDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');

export const ItemText = ({item}) => {
    const {language} = useContent();
    const text = pick(item.text, language);
    return item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{text}</a> : text;
};

export const ItemNote = ({item}) => {
    const {language} = useContent();
    const note = pick(item.note, language);
    return note ? <p className="now-item-note">{note}</p> : null;
};

export const TimelineEntry = ({item, withYear = false}) => {
    const {language, formatDate} = useContent();
    return (
        <li className="now-entry">
            <div className="now-entry-meta">
                {item.date && (
                    <time dateTime={item.date}>{formatDate(item.date, withYear ? undefined : {year: false})}</time>
                )}
                {item.kind && <span className="now-entry-kind">{pick(item.kind, language)}</span>}
            </div>
            <div className="now-entry-text"><ItemText item={item}/></div>
            <ItemNote item={item}/>
        </li>
    );
};

/** items: { id, text, note, url, date }, with kind (the section's title) where there are sections. */
const Timeline = ({items}) => {
    const {formatDate} = useContent();

    const months = [];
    for (const item of [...items].sort(byDateDesc)) {
        const key = item.date ? item.date.slice(0, 7) : '';
        const last = months[months.length - 1];
        if (last && last.key === key) last.items.push(item);
        else months.push({key, items: [item]});
    }

    return (
        <ol className="now-timeline">
            {months.map((month) => (
                <li key={month.key || 'undated'} className="now-month">
                    {month.key && (
                        <h2 className="now-month-title">
                            <time dateTime={month.key}>{formatDate(month.key, {month: 'long', day: false})}</time>
                        </h2>
                    )}
                    <ul className="now-month-list">
                        {month.items.map((item) => <TimelineEntry key={item.id} item={item}/>)}
                    </ul>
                </li>
            ))}
        </ol>
    );
};

export default Timeline;
