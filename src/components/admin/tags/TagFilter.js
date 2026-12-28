import React, { useEffect, useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import TagIcon from './TagIcon';

/** The Tags button and its list. filter comes from useTagFilter. */
const TagFilter = ({ filter: { tags, selected, toggle, selectAll, clear } }) => {
    const { t, formatNumber } = useContent();
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const wrapRef = useRef(null);
    const query = search.trim().toLowerCase();
    const found = tags.filter(({ key }) => key.includes(query));

    useEffect(() => {
        if (!open) return undefined;
        const onMouseDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
        const onKeyDown = (e) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onMouseDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    return (
        <div className="admin-todo-tag-filter-wrap" ref={wrapRef}>
            <button
                type="button"
                className={`admin-todo-tag-filter-btn ${selected.size > 0 ? 'has-active' : ''} ${open ? 'is-open' : ''}`}
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                title={t('admin.networkingSection.filterByTags')}
            >
                <TagIcon size={13} />
                <span>{t('admin.networkingSection.tags')}</span>
                {selected.size > 0 && (
                    <span className="admin-todo-tag-filter-badge">
                        {formatNumber(selected.size)}
                    </span>
                )}
                <svg className={`admin-todo-tag-filter-arrow ${open ? 'rotated' : ''}`} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>

            {open && (
                <div className="admin-todo-tag-dropdown-menu">
                    <div className="admin-todo-tag-dropdown-header">
                        <span className="admin-todo-tag-dropdown-title">
                            {t('admin.networkingSection.filterByTags')}
                        </span>
                    </div>

                    {tags.length > 5 && (
                        <div className="admin-todo-tag-dropdown-search">
                            <input
                                type="text"
                                placeholder={t('admin.networkingSection.searchTagsPlaceholder')}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="admin-todo-tag-dropdown-search-input"
                                autoFocus
                            />
                        </div>
                    )}

                    <div className="admin-todo-tag-dropdown-list">
                        {tags.length === 0 ? (
                            <div className="admin-todo-tag-dropdown-empty">
                                {t('admin.networkingSection.noTagsFound')}
                            </div>
                        ) : found.length === 0 ? (
                            <div className="admin-todo-tag-dropdown-empty">
                                {t('admin.networkingSection.noMatchingTags')}
                            </div>
                        ) : (
                            found.map((tag) => {
                                const isSelected = selected.has(tag.key);
                                return (
                                    <button
                                        key={tag.key}
                                        type="button"
                                        className={`admin-todo-tag-dropdown-item ${isSelected ? 'is-selected' : ''}`}
                                            aria-pressed={isSelected}
                                        onClick={() => toggle(tag.key)}
                                    >
                                        <span className={`admin-todo-tag-checkbox ${isSelected ? 'checked' : ''}`}>
                                            {isSelected && (
                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="20 6 9 17 4 12" />
                                                </svg>
                                            )}
                                        </span>
                                        <span className="admin-todo-tag-dropdown-item-name">
                                            {tag.label}
                                        </span>
                                        <span className="admin-todo-tag-dropdown-item-count">
                                            {formatNumber(tag.count)}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    {tags.length > 0 && (
                        <div className="admin-todo-tag-dropdown-footer">
                            <span className="admin-todo-tag-dropdown-summary">
                                {t('admin.networkingSection.selectedCount', { count: formatNumber(selected.size) })}
                            </span>
                            <div className="admin-todo-tag-dropdown-footer-actions">
                                {selected.size < tags.length && (
                                    <button
                                        type="button"
                                        className="admin-todo-tag-dropdown-select-all-btn"
                                        onClick={selectAll}
                                    >
                                        {t('admin.networkingSection.selectAllTags')}
                                    </button>
                                )}
                                {selected.size > 0 && (
                                    <button
                                        type="button"
                                        className="admin-todo-tag-dropdown-clear-btn"
                                        onClick={clear}
                                    >
                                        {t('admin.networkingSection.clearTags')}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default TagFilter;
