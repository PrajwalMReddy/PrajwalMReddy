import React from 'react';
import { SearchIcon } from './screenTimeIcons';

/** The search box above the page, as in To-do and Networking. */
const ScreenTimeSearch = ({ search, onSearch, words }) => (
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
);

export default ScreenTimeSearch;
