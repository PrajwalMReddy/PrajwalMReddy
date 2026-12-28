import React from 'react';
import { useContent } from '../../../utils/ContentContext';
import { toTags } from '../../../utils/tags';
import TagIcon from './TagIcon';

/** An item's tags. Pressing one filters the list by it. filter comes from useTagFilter. */
const TagBadges = ({ tags, filter }) => {
    const { t } = useContent();
    return toTags(tags).map((tag) => {
        const key = tag.toLowerCase();
        const active = filter.selected.has(key);
        return (
            <button
                key={key}
                type="button"
                className={`admin-networking-tag-badge ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={(e) => {
                    e.stopPropagation();
                    filter.toggle(key);
                }}
                title={t(active ? 'admin.networkingSection.activeTagFilter' : 'admin.networkingSection.filterByTag', { tag })}
            >
                <TagIcon size={9} />
                <span>{tag}</span>
            </button>
        );
    });
};

export default TagBadges;
