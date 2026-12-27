import React, { useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import { EditIcon, TagIcon } from './screenTimeIcons';

const FIRST_ROWS = 10;
const FILTERS = { all: '', apps: 'app:', sites: 'site:' };

/** Changing the tags and the daily limit of one app or website. Every change is saved at once. */
const Editor = ({ item, tags, words, onAddTags, onRemoveTag, onLimit }) => {
    const [text, setText] = useState('');
    const own = item.tags.map((id) => tags.find((tag) => tag.id === id));
    const typed = text.trim().replace(/^#/, '').toLowerCase();
    const others = tags.filter(({ id, name }) => !item.tags.includes(id) && name.toLowerCase().includes(typed));

    const add = async (event) => {
        event.preventDefault();
        if (text.trim() && await onAddTags(item, text)) setText('');
    };

    return (
        <div className="screen-time-options">
            <form className="admin-todo-tags-section" onSubmit={add}>
                <label className="admin-todo-tags-label" htmlFor={`tags-${item.key}`}>{words('tags')}</label>
                {own.length > 0 && (
                    <div className="admin-todo-tag-pills">
                        {own.map((tag) => (
                            <span key={tag.id} className="admin-todo-tag-pill">
                                {tag.name}
                                <button type="button" className="admin-todo-tag-remove" onClick={() => onRemoveTag(item, tag.id)} aria-label={words('removeTag', { name: tag.name })} title={words('removeTag', { name: tag.name })}>✕</button>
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
                        {others.map((tag) => (
                            <button key={tag.id} type="button" className="admin-networking-tag-badge" onClick={async () => await onAddTags(item, tag.name) && setText('')}>
                                <span aria-hidden="true">+</span>
                                <span>{tag.name}</span>
                            </button>
                        ))}
                    </div>
                )}
            </form>
            <label className="screen-time-limit">
                <span className="admin-todo-tags-label">{words('limit')}</span>
                <input
                    key={item.limit || 0}
                    type="number"
                    className="admin-todo-tag-input"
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
    );
};

/** Every app and website shown, with its tags. Pressing a tag shows only what has it. */
const ScreenTimeList = ({
    items, tags, total, selected, changeOf, toneOf, words, duration, percent, onToggleTag, onAddTags, onRemoveTag, onLimit,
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
                    const toggleOpen = () => setOpen(isOpen ? null : item.key);
                    return (
                        <li key={item.key} style={toneOf(item.mainTag)}>
                            <div className="screen-time-row">
                                <span className="screen-time-letter" aria-hidden="true">{[...item.name][0]?.toUpperCase()}</span>
                                <div className="screen-time-name">
                                    <strong>{item.name}</strong>
                                    {item.key.startsWith('site:') && <span>{item.app}</span>}
                                </div>
                                <div className="admin-networking-card-tags">
                                    {item.tags.map((id) => {
                                        const { name } = tags.find((tag) => tag.id === id);
                                        const isActive = selected.has(id);
                                        return (
                                            <button
                                                key={id}
                                                type="button"
                                                className={`admin-networking-tag-badge ${isActive ? 'is-active' : ''}`}
                                                aria-pressed={isActive}
                                                title={words(isActive ? 'stopFilter' : 'filterByTag', { name })}
                                                onClick={() => onToggleTag(id)}
                                            >
                                                <TagIcon size={9} />
                                                <span>{name}</span>
                                            </button>
                                        );
                                    })}
                                    {!item.tags.length && !isOpen && (
                                        <button type="button" className="screen-time-add-tag" onClick={toggleOpen}>{words('addTag')}</button>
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
                                <button
                                    type="button"
                                    className="admin-networking-card-icon-btn screen-time-edit"
                                    aria-expanded={isOpen}
                                    aria-label={words('edit', { name: item.name })}
                                    title={words('edit', { name: item.name })}
                                    onClick={toggleOpen}
                                >
                                    <EditIcon />
                                </button>
                            </div>
                            {isOpen && <Editor item={item} tags={tags} words={words} onAddTags={onAddTags} onRemoveTag={onRemoveTag} onLimit={onLimit} />}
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
