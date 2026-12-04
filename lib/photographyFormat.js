/**
 * Photography content used to be stored as two parallel lists, { en: [...], kn: [...] }.
 * It is now one list where each photo carries both languages. This turns the old
 * shape into the new one; anything else is returned unchanged.
 */
function isLegacyPhotographyData(data) {
    return !!data && !Array.isArray(data) && typeof data === 'object' && (Array.isArray(data.en) || Array.isArray(data.kn));
}

function unifyLegacyPhotographyData(data) {
    if (!isLegacyPhotographyData(data)) return data;
    const enList = data.en || [];
    const knList = data.kn || [];
    return enList.map((enItem, idx) => {
        const knItem = knList.find((k) => k.filename === enItem.filename) || knList[idx] || {};
        return {
            id: enItem.id || (enItem.filename ? enItem.filename.replace(/\.[^/.]+$/, '') : `photo-${idx}`),
            filename: enItem.filename || '',
            title: { en: enItem.title || '', kn: knItem.title || '' },
            date: { en: enItem.date || '', kn: knItem.date || '' },
            location: {
                place: {
                    en: enItem.location?.place || '',
                    kn: knItem.location?.place || '',
                },
                lat: enItem.location?.lat ?? knItem.location?.lat ?? null,
                lng: enItem.location?.lng ?? knItem.location?.lng ?? null,
            },
        };
    });
}

module.exports = { isLegacyPhotographyData, unifyLegacyPhotographyData };
