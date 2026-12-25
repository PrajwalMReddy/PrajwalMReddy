/**
 * Word meanings, in English: Wiktionary for words of any language, and Alar (alar.ink, the Kannada–English
 * dictionary by V. Krishna) for Kannada words, which Wiktionary has few of.
 */
const TIMEOUT_MS = 8000;
const MAX_WORD = 60;
const MOST_LANGUAGES = 3;
const MOST_KINDS = 5;
const MOST_MEANINGS = 5;

const isKannada = (text) => /\p{Script=Kannada}/u.test(text);

/** The word to look up, without the punctuation, joiners and note numbers around it. '' if it can't be one. */
const cleanWord = (value) => {
    const word = String(value || '')
        .normalize('NFC')
        .replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
        .replace(/[’ʼ]/g, "'")
        .replace(/\s+/g, ' ')
        .replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, '');
    return word.length <= MAX_WORD && /^[\p{L}\p{M}\p{N}' .-]+$/u.test(word) ? word : '';
};

async function getJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
    return res.json();
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = (html) => String(html || '')
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(ol|ul|dl)\b[\s\S]*$/i, '') // narrower senses and quotations
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, code) => String.fromCodePoint(code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code)))
    .replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/\s+/g, ' ')
    .trim();

// "plural of <b>hypothesis</b>" → hypothesis
const baseForm = (html) => {
    const link = String(html).match(/form-of-definition-link[\s\S]*?title="([^"]+)"/);
    return link ? plain(link[1]) : '';
};

async function wiktionaryPage(word) {
    const page = await getJson(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word.replace(/ /g, '_'))}`);
    const bases = new Set();
    const entries = Object.values(page || {}).flat()
        .filter((part) => part.language && part.language !== 'Translingual')
        .map((part) => ({
            word,
            language: part.language,
            kind: part.partOfSpeech || '',
            meanings: (part.definitions || []).map(({ definition }) => {
                const base = baseForm(definition);
                if (base && base !== word) bases.add(`${part.language}:${base}`);
                return plain(definition);
            }).filter(Boolean).slice(0, MOST_MEANINGS),
            source: 'wiktionary',
        }))
        .filter((entry) => entry.meanings.length);
    return { entries, bases: [...bases] };
}

async function wiktionary(word, language) {
    const lower = word.toLowerCase();
    let found = await wiktionaryPage(lower);
    if (!found.entries.length && lower !== word) found = await wiktionaryPage(word);
    // An English word's own meaning only; a word that isn't English in the languages that have it
    const languages = [...new Set(found.entries.map((entry) => entry.language))];
    const wanted = language || (languages.includes('English') ? 'English' : '');
    const keep = wanted ? [wanted] : languages.slice(0, MOST_LANGUAGES);
    const entries = found.entries.filter((entry) => keep.includes(entry.language)).slice(0, MOST_KINDS);

    // "ran" only says it is the past of "run", so the meaning of "run" is added
    const base = found.bases.find((name) => name.startsWith(`${keep[0]}:`))?.split(':')[1];
    if (base) {
        const more = await wiktionaryPage(base).catch(() => ({ entries: [] }));
        entries.push(...more.entries.filter((entry) => entry.language === keep[0]).slice(0, MOST_KINDS));
    }
    return entries;
}

/** Alar finds words that sound alike, so only the ones spelled the same are kept. */
async function alar(word) {
    const answer = await getJson(`https://alar.ink/api/dictionary/kannada/english/${encodeURIComponent(word)}`);
    const byKind = new Map();
    (answer?.data?.entries || [])
        .filter((entry) => (entry.content || []).some((text) => cleanWord(text) === word))
        .forEach((entry) => (entry.relations || []).forEach((meaning) => {
            const kind = meaning.relation?.types?.[0] || '';
            const text = plain(meaning.content?.[0]);
            if (!text) return;
            if (!byKind.has(kind)) byKind.set(kind, []);
            byKind.get(kind).push(text);
        }));
    const entries = [...byKind].map(([kind, meanings]) => ({ word, language: 'Kannada', kind, meanings, source: 'alar' }));
    // "= ಮಾಡ1" only points to another entry, so it is shown just when there is nothing else
    const own = entries
        .map((entry) => ({ ...entry, meanings: entry.meanings.filter((text) => !text.startsWith('=')) }))
        .filter((entry) => entry.meanings.length);
    return (own.length ? own : entries).slice(0, MOST_KINDS)
        .map((entry) => ({ ...entry, meanings: entry.meanings.slice(0, MOST_MEANINGS) }));
}

// Kannada words carry their case, number and tense at the end; dictionaries list them without.
const NOUN_CASES = '(?:ನ್ನು|ಲ್ಲಿ|ಿಂದ|ಿಗೆ|ು|)';
const KANNADA_ENDINGS = [
    [/ಗಳ(?:ನ್ನು|ಲ್ಲಿ|ಿಂದ|ಿಗೆ|ು|)$/, ['', 'ು']],          // ಪುಸ್ತಕಗಳಲ್ಲಿ → ಪುಸ್ತಕ
    [/(?:ದಲ್ಲಿ|ದಿಂದ|ವನ್ನು|ಕ್ಕೆ|ವು|ದ)$/, ['']],             // ಪುಸ್ತಕದಲ್ಲಿ → ಪುಸ್ತಕ
    [/(?:ಯನ್ನು|ಯಲ್ಲಿ|ಯಿಂದ|ಯು|ಯ|ಗೆ)$/, ['']],              // ಮನೆಯಲ್ಲಿ → ಮನೆ
    [/ಿನ(?:ಲ್ಲಿ|ಿಂದ|)$/, ['ು']],                           // ಊರಿನಲ್ಲಿ → ಊರು
    [/(?:ಿಗೆ|ನ್ನು|ಲ್ಲಿ|ಿಂದ)$/, ['ು', '']],                  // ಊರಿಗೆ → ಊರು
    [new RegExp(`[ನರ]${NOUN_CASES}$`), ['']],               // ಹುಡುಗನಿಗೆ → ಹುಡುಗ
    [/ಯು(?:ತ್ತ|ವ).*$/, ['']],                               // ಬರೆಯುತ್ತಾನೆ → ಬರೆ
    [/ು(?:ತ್ತ|ವ).*$/, ['ು']],                               // ಮಾಡುತ್ತಾನೆ → ಮಾಡು
    [/ಿ(?:ದ.*|)$/, ['ು']],                                  // ಮಾಡಿದನು → ಮಾಡು
    [/ದ(?:ನು|ಳು|ರು|ೆನು|ೆವು|ಿತು)$/, ['']],                   // ಬರೆದನು → ಬರೆ
    [/ಲು$/, ['ು', '']],                                     // ಮಾಡಲು → ಮಾಡು
];

// Past tenses that aren't made from the listed form: ಹೋದನು, ಬಂದಿದ್ದರು, ಕೊಟ್ಟು
const PAST = {
    ಹೋದ: 'ಹೋಗು', ಹೋಯಿ: 'ಹೋಗು', ಆದ: 'ಆಗು', ಆಯಿ: 'ಆಗು', ಬಂದ: 'ಬರು', ತಂದ: 'ತರು', ಇದ್ದ: 'ಇರು', ಎಂದ: 'ಎನ್ನು', ತಿಂದ: 'ತಿನ್ನು',
    ಕೊಂದ: 'ಕೊಲ್ಲು', ನಿಂತ: 'ನಿಲ್ಲು', ಗೆದ್ದ: 'ಗೆಲ್ಲು', ಬಿದ್ದ: 'ಬೀಳು', ಎದ್ದ: 'ಏಳು', ಕಂಡ: 'ಕಾಣು', ಕೊಂಡ: 'ಕೊಳ್ಳು', ಉಂಡ: 'ಉಣ್ಣು',
    ಕೊಟ್ಟ: 'ಕೊಡು', ಬಿಟ್ಟ: 'ಬಿಡು', ಇಟ್ಟ: 'ಇಡು', ಸುಟ್ಟ: 'ಸುಡು', ಪಟ್ಟ: 'ಪಡು', ಸತ್ತ: 'ಸಾಯು', ಅತ್ತ: 'ಅಳು', ಹೊತ್ತ: 'ಹೊರು',
};
const PAST_ENDINGS = '(?:ನು|ಳು|ರು|ೆನು|ೆವು|ಿತು|ವು|ು|ಿ.*|ಾಗ|)$';
const pastOf = (word) => Object.keys(PAST).find((past) => new RegExp(`^${past}${PAST_ENDINGS}`).test(word));

/** The forms a Kannada word may be listed under, the likeliest first. */
const kannadaStems = (word) => {
    const words = [word];
    if (/[ೂೇ]$/.test(word)) words.push(word.slice(0, -1), `${word.slice(0, -1)}ು`); // ಮನೆಯೂ, ಅವನೇ
    const past = pastOf(word);
    const stems = new Set([...(past ? [PAST[past]] : []), ...words.slice(1)]);
    words.forEach((form) => KANNADA_ENDINGS.forEach(([ending, replacements]) => {
        const root = form.replace(ending, '');
        if (root === form || [...root].length < 2) return;
        replacements.forEach((end) => stems.add(root + end));
    }));
    stems.delete(word);
    return [...stems].slice(0, 8);
};

async function kannada(word) {
    const both = await Promise.allSettled([alar(word), wiktionary(word, 'Kannada')]);
    if (both.every((one) => one.status === 'rejected')) throw both[0].reason;
    const entries = both.flatMap((one) => one.value || []);
    // ಊರಿಗೆ is a sweet of that name, but far more often "to the town"
    const dative = /ಿಗೆ$/.test(word);
    if ((entries.length && !dative) || word.includes(' ')) return entries;
    const stems = await Promise.all(kannadaStems(word).map((stem) => alar(stem).catch(() => [])));
    return [...(stems.find((found) => found.length) || []), ...entries];
}

/** { word, entries: [{ word, language, kind, meanings, source }] }; no entries when it isn't in the dictionaries. */
async function lookUp(value) {
    const word = cleanWord(value);
    if (!word) return { word: '', entries: [] };
    return { word, entries: await (isKannada(word) ? kannada(word) : wiktionary(word)) };
}

module.exports = { lookUp, cleanWord, kannadaStems, plain };
