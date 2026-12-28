import { useCallback, useEffect, useMemo, useState } from 'react';
import { toTags } from '../../../utils/tags';

const saved = (key) => {
    try {
        const keys = JSON.parse(localStorage.getItem(key));
        return new Set(Array.isArray(keys) ? keys : []);
    } catch {
        return new Set();
    }
};

/**
 * The tags of a list of items ({ tags }), and which of them it is filtered by, remembered on this device.
 * Goes with TagFilter and TagBadges.
 */
export const useTagFilter = (storageKey, items) => {
    const [chosen, setChosen] = useState(() => saved(storageKey));

    useEffect(() => {
        try { localStorage.setItem(storageKey, JSON.stringify([...chosen])); } catch { /* only not remembered */ }
    }, [storageKey, chosen]);

    const tags = useMemo(() => {
        const found = new Map();
        items.forEach((item) => toTags(item.tags).forEach((label) => {
            const key = label.toLowerCase();
            if (found.has(key)) found.get(key).count += 1;
            else found.set(key, { key, label, count: 1 });
        }));
        return [...found.values()].sort((a, b) => a.label.localeCompare(b.label));
    }, [items]);

    // A tag that nothing has any more must not hide everything
    const selected = useMemo(() => new Set(tags.map(({ key }) => key).filter((key) => chosen.has(key))), [tags, chosen]);

    const toggle = useCallback((key) => setChosen((before) => {
        const next = new Set(before);
        if (!next.delete(key)) next.add(key);
        return next;
    }), []);

    return {
        tags,
        selected,
        toggle,
        selectAll: () => setChosen(new Set(tags.map(({ key }) => key))),
        clear: () => setChosen(new Set()),
        /** Whether an item has one of the chosen tags, or none are chosen. */
        matches: useCallback((item) => !selected.size || toTags(item.tags).some((tag) => selected.has(tag.toLowerCase())), [selected]),
    };
};
