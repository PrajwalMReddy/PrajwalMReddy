// Budget table filtering: a plain text search plus explicit filters (category or type,
// date range, amount range). The search box only matches words in the item and category;
// dates and amounts are filtered with their own controls instead of parsed from the text.

export const EMPTY_BUDGET_FILTERS = {
    query: '',
    category: '',
    type: '',
    from: '',
    to: '',
    min: '',
    max: '',
};

export const hasActiveBudgetFilters = (filters = {}) =>
    Object.keys(EMPTY_BUDGET_FILTERS).some((key) => String(filters[key] ?? '').trim() !== '');

// YYYY-MM-DD of an entry's date, in the stored calendar day (no time-zone shift).
const getEntryDay = (entry) => {
    if (!entry?.date) return '';
    if (entry.date instanceof Date) {
        if (Number.isNaN(entry.date.getTime())) return '';
        const d = entry.date;
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    const str = String(entry.date).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return '';
    return getEntryDay({ date: parsed });
};

export const getBudgetEntryAmount = (entry) => Number(entry?.cost ?? entry?.value ?? 0) || 0;

export const matchesBudgetText = (entry, query) => {
    const needle = String(query || '').trim().toLowerCase();
    if (!needle) return true;
    const haystack = `${entry?.item || ''} ${entry?.category || ''}`.toLowerCase();
    return haystack.includes(needle);
};

export const filterBudgetEntries = (entries = [], filters = {}, getType = (entry) => entry?.type) => {
    if (!hasActiveBudgetFilters(filters)) return entries;
    const category = String(filters.category || '').trim().toLowerCase();
    const min = filters.min === '' || filters.min == null ? null : Number(filters.min);
    const max = filters.max === '' || filters.max == null ? null : Number(filters.max);
    // A reversed range (from after to, min above max) still filters the span the user meant.
    const [from, to] = filters.from && filters.to && filters.from > filters.to
        ? [filters.to, filters.from]
        : [filters.from, filters.to];
    const [low, high] = min !== null && max !== null && min > max ? [max, min] : [min, max];

    return entries.filter((entry) => {
        if (!matchesBudgetText(entry, filters.query)) return false;
        if (category && String(entry?.category || '').trim().toLowerCase() !== category) return false;
        if (filters.type && getType(entry) !== filters.type) return false;
        if (from || to) {
            const day = getEntryDay(entry);
            if (!day) return false;
            if (from && day < from) return false;
            if (to && day > to) return false;
        }
        const amount = getBudgetEntryAmount(entry);
        if (low !== null && !Number.isNaN(low) && amount < low) return false;
        if (high !== null && !Number.isNaN(high) && amount > high) return false;
        return true;
    });
};
