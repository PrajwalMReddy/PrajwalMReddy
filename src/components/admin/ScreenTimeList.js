import React, { useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { TagIcon } from './screenTimeIcons';

const NEW = 'new';
const FIRST_ROWS = 10;
const FILTERS = { all: '', apps: 'app:', sites: 'site:' };

/** The category of one app or website. A new one is typed in the same place. */
const CategoryField = ({ item, categories, words, onCategory, onNewCategory }) => {
    const [adding, setAdding] = useState(false);
    if (!adding) {
        return (
            <select
                className="screen-time-category-field"
                value={item.category}
                aria-label={words('categoryOf', { name: item.name })}
                onChange={({ target }) => (target.value === NEW ? setAdding(true) : onCategory(item, target.value))}
            >
                {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                <option value={NEW}>{words('newCategoryOption')}</option>
            </select>
        );
    }
    const add = async (event) => {
        const name = event.target.value.trim().replace(/\s+/g, ' ');
        if (!name || await onNewCategory(item, name)) setAdding(false);
    };
    return (
        <input
            type="text"
            className="screen-time-category-field"
            maxLength="40"
            autoFocus
            placeholder={words('newCategory')}
            aria-label={words('newCategoryFor', { name: item.name })}
            onBlur={add}
            onKeyDown={(event) => {
                if (event.key === 'Enter') event.target.blur();
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                event.target.value = '';
                event.target.blur();
            }}
        />
    );
};

/** The tags of one app or website, to add and remove. Several can be typed at once, with commas between them. */
const TagEditor = ({ item, tags, words, onTags }) => {
    const [text, setText] = useState('');
    const typed = text.trim().replace(/^#/, '').toLowerCase();
    const own = item.tags.map((name) => name.toLowerCase());
    const others = tags.filter(({ id }) => !own.includes(id) && id.includes(typed));

    const add = (names) => {
        onTags(item, [...item.tags, ...names]);
        setText('');
    };

    return (
        <form
            className="admin-todo-tags-section"
            onSubmit={(event) => {
                event.preventDefault();
                if (text.trim()) add(text.split(','));
            }}
        >
            <label htmlFor={`tags-${item.key}`}>{words('tags')}</label>
            {item.tags.length > 0 && (
                <div className="admin-todo-tag-pills">
                    {item.tags.map((name) => (
                        <span key={name} className="admin-todo-tag-pill">
                            {name}
                            <button
                                type="button"
                                className="admin-todo-tag-remove"
                                aria-label={words('removeTag', { name })}
                                title={words('removeTag', { name })}
                                onClick={() => onTags(item, item.tags.filter((tag) => tag !== name))}
                            >
                                ✕
                            </button>
                        </span>
                    ))}
                </div>
            )}
            <div className="admin-todo-tag-input-row">
                <input
                    id={`tags-${item.key}`}
                    type="text"
                    className="admin-todo-tag-input"
                    autoComplete="off"
                    placeholder={words('addTagPlaceholder')}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                />
                <button type="submit" className="admin-todo-tag-add-btn">{words('addTag')}</button>
            </div>
            {others.length > 0 && (
                <div className="screen-time-suggested" role="group" aria-label={words('yourTags')}>
                    {others.map(({ id, name }) => (
                        <button key={id} type="button" className="admin-networking-tag-badge" onClick={() => add([name])}>
                            <span aria-hidden="true">+</span>
                            <span>{name}</span>
                        </button>
                    ))}
                </div>
            )}
        </form>
    );
};

/** Every app and website of the period. Its tags and limit open below a row. */
const ScreenTimeList = ({
    items, categories, total, changeOf, toneOf, words, duration, percent, onCategory, onNewCategory, onLimit, tags, selectedTags, onTags, onToggleTag,
}) => {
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
                        <li key={item.key} style={toneOf(categories.find(({ id }) => id === item.category))}>
                            <div className="screen-time-row">
                                <span className="screen-time-letter" aria-hidden="true">{[...item.name][0]?.toUpperCase()}</span>
                                <div className="screen-time-name">
                                    <strong>{item.name}</strong>
                                    {item.key.startsWith('site:') && <span>{item.app}</span>}
                                    {item.tags.length > 0 && (
                                        <div className="admin-networking-card-tags">
                                            {item.tags.map((name) => {
                                                const isActive = selectedTags.has(name.toLowerCase());
                                                return (
                                                    <button
                                                        key={name}
                                                        type="button"
                                                        className={`admin-networking-tag-badge ${isActive ? 'is-active' : ''}`}
                                                        aria-pressed={isActive}
                                                        title={words(isActive ? 'stopFilter' : 'filterByTag', { name })}
                                                        onClick={() => onToggleTag(name.toLowerCase())}
                                                    >
                                                        <TagIcon size={9} />
                                                        {name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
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
                                <CategoryField item={item} categories={categories} words={words} onCategory={onCategory} onNewCategory={onNewCategory} />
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
                                    <TagEditor item={item} tags={tags} words={words} onTags={onTags} />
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
