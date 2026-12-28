/** Tags typed or saved as "a, #b" or ['a', 'b'], as a list with no repeats. */
export const toTags = (value) => {
    const seen = new Set();
    return (Array.isArray(value) ? value : [value])
        .flatMap((tag) => String(tag ?? '').split(','))
        .map((tag) => tag.trim().replace(/^#/, '').trim())
        .filter((tag) => tag && !seen.has(tag.toLowerCase()) && seen.add(tag.toLowerCase()));
};
