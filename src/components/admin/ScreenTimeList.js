import React, { useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { KINDS } from '../../../lib/screenTime';

const FIRST_ROWS = 10;
const FILTERS = { all: '', apps: 'app:', sites: 'site:' };

/** Every app and website of the period. The limit and "don't record" open below a row. */
const ScreenTimeList = ({ items, total, changeOf, words, duration, percent, onKind, onLimit, onIgnore }) => {
    const { formatNumber } = useContent();
    const [filter, setFilter] = useState('all');
    const [showAll, setShowAll] = useState(false);
    const [open, setOpen] = useState(null);

    const matching = items.filter((item) => item.key.startsWith(FILTERS[filter]));
    const shown = showAll ? matching : matching.slice(0, FIRST_ROWS);

    return (
        <section className="bs-card">
            <header className="bs-card-head bs-card-head-wrap">
                <h2>{words('appsAndSites')}</h2>
                <div className="screen-time-filters" role="group" aria-label={words('show')}>
                    {Object.keys(FILTERS).map((name) => (
                        <button key={name} type="button" aria-pressed={filter === name} onClick={() => { setFilter(name); setShowAll(false); }}>
                            {words(`filters.${name}`)}
                        </button>
                    ))}
                </div>
            </header>
            <p className="screen-time-note">{matching.length ? `${words('listHelp')} ${matching.some(changeOf) ? words('changeHelp') : ''}` : words('noneOfThese')}</p>
            <ul className="screen-time-list">
                {shown.map((item) => {
                    const change = changeOf(item);
                    const isOpen = open === item.key;
                    return (
                        <li key={item.key} className={`is-${item.kind}`}>
                            <div className="screen-time-row">
                                <span className="screen-time-letter" aria-hidden="true">{[...item.name][0]?.toUpperCase()}</span>
                                <div className="screen-time-name">
                                    <strong>{item.name}</strong>
                                    {item.key.startsWith('site:') && <span>{item.app}</span>}
                                </div>
                                <div className="screen-time-amount">
                                    <div>
                                        <strong>{duration(item.seconds)}</strong>
                                        <span>{percent(item.seconds, total)}</span>
                                        {change && (
                                            <span className="screen-time-change" title={change.full}>
                                                <span aria-hidden="true">{change.short}</span>
                                                <span className="screen-time-visually-hidden">{change.full}</span>
                                            </span>
                                        )}
                                    </div>
                                    <div className="screen-time-track" aria-hidden="true">
                                        <span style={{ width: `${(item.seconds / items[0].seconds) * 100}%` }} />
                                    </div>
                                </div>
                                <select
                                    value={item.kind}
                                    aria-label={words('kindOf', { name: item.name })}
                                    onChange={(event) => onKind(item, event.target.value)}
                                >
                                    {KINDS.map((kind) => <option key={kind} value={kind}>{words(`kinds.${kind}`)}</option>)}
                                </select>
                                <button
                                    type="button"
                                    className="screen-time-button screen-time-more"
                                    aria-expanded={isOpen}
                                    aria-label={words('optionsOf', { name: item.name })}
                                    onClick={() => setOpen(isOpen ? null : item.key)}
                                >
                                    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M5 8l5 5 5-5" />
                                    </svg>
                                </button>
                            </div>
                            {isOpen && (
                                <div className="screen-time-options">
                                    <label>
                                        <span>{words('limit')}</span>
                                        <input
                                            key={item.limit || 0}
                                            type="number"
                                            min="0"
                                            max="1440"
                                            step="5"
                                            defaultValue={item.limit || ''}
                                            placeholder={words('noLimit')}
                                            onBlur={(event) => onLimit(item, event.target.value)}
                                            onKeyDown={(event) => event.key === 'Enter' && event.target.blur()}
                                        />
                                    </label>
                                    <button type="button" className="screen-time-button" onClick={() => onIgnore(item)}>{words('ignore')}</button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
            {matching.length > FIRST_ROWS && (
                <button type="button" className="screen-time-button" onClick={() => setShowAll(!showAll)}>
                    {words(showAll ? 'showFewer' : 'showAll', { count: formatNumber(matching.length) })}
                </button>
            )}
        </section>
    );
};

export default ScreenTimeList;
