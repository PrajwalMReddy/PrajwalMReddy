import React, { useState } from 'react';
import { useContent } from '../../utils/ContentContext';
import ScreenTimeMenu from './ScreenTimeMenu';
import { SearchIcon, TagIcon } from './screenTimeIcons';

const SEARCH_FROM = 6; // tags, from which the list can be searched

/**
 * The search box and the tag menu above the page, as in To-do and Networking.
 * tags: [{ id, name, count }], the id being the name in lower case. selected: a Set of ids.
 * children: more menus, after the tags.
 */
const ScreenTimeFilters = ({ tags, selected, onSelect, search, onSearch, words, children }) => {
    const { formatNumber } = useContent();
    const [tagSearch, setTagSearch] = useState('');

    const toggle = (id) => {
        const next = new Set(selected);
        if (!next.delete(id)) next.add(id);
        onSelect(next);
    };
    const wanted = tagSearch.trim().toLowerCase();
    const shown = tags.filter(({ name }) => name.toLowerCase().includes(wanted));

    return (
        <div className="admin-todo-controls-group screen-time-controls">
            <div className="admin-todo-search-wrap">
                <span className="admin-todo-search-icon" aria-hidden="true"><SearchIcon /></span>
                <input
                    type="text"
                    className="admin-todo-search-input"
                    data-shortcut="search"
                    placeholder={words('search')}
                    aria-label={words('search')}
                    value={search}
                    onChange={(event) => onSearch(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape' || !search) return;
                        event.stopPropagation();
                        onSearch('');
                    }}
                />
                {search && (
                    <button type="button" className="admin-todo-search-clear" onClick={() => onSearch('')} aria-label={words('clearSearch')} title={words('clearSearch')}>
                        ✕
                    </button>
                )}
            </div>

            <ScreenTimeMenu
                icon={<TagIcon size={13} />}
                label={words('tags')}
                title={words('filterByTags')}
                count={selected.size > 0 && formatNumber(selected.size)}
            >
                {tags.length >= SEARCH_FROM && (
                    <div className="admin-todo-tag-dropdown-search">
                        <input
                            type="text"
                            className="admin-todo-tag-dropdown-search-input"
                            placeholder={words('searchTags')}
                            aria-label={words('searchTags')}
                            value={tagSearch}
                            onChange={(event) => setTagSearch(event.target.value)}
                        />
                    </div>
                )}
                <div className="admin-todo-tag-dropdown-list">
                    {!shown.length && <div className="admin-todo-tag-dropdown-empty">{words(tags.length ? 'noMatchingTags' : 'noTags')}</div>}
                    {shown.map((tag) => {
                        const isSelected = selected.has(tag.id);
                        return (
                            <button
                                key={tag.id}
                                type="button"
                                className={`admin-todo-tag-dropdown-item ${isSelected ? 'is-selected' : ''}`}
                                aria-pressed={isSelected}
                                onClick={() => toggle(tag.id)}
                            >
                                <span className={`admin-todo-tag-checkbox ${isSelected ? 'checked' : ''}`} aria-hidden="true">
                                    {isSelected && (
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                    )}
                                </span>
                                <span className="admin-todo-tag-dropdown-item-name">{tag.name}</span>
                                <span className="admin-todo-tag-dropdown-item-count">{formatNumber(tag.count)}</span>
                            </button>
                        );
                    })}
                </div>
                {tags.length > 0 && (
                    <div className="admin-todo-tag-dropdown-footer">
                        <span className="admin-todo-tag-dropdown-summary">{words('selectedCount', { count: formatNumber(selected.size) })}</span>
                        <div className="admin-todo-tag-dropdown-footer-actions">
                            {selected.size < tags.length && (
                                <button type="button" className="admin-todo-tag-dropdown-select-all-btn" onClick={() => onSelect(new Set(tags.map(({ id }) => id)))}>
                                    {words('selectAll')}
                                </button>
                            )}
                            {selected.size > 0 && (
                                <button type="button" className="admin-todo-tag-dropdown-clear-btn" onClick={() => onSelect(new Set())}>
                                    {words('clear')}
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </ScreenTimeMenu>
            {children}
        </div>
    );
};

export default ScreenTimeFilters;
