/**
 * Word meanings, in English: Wiktionary for words of any language, and Alar (alar.ink, the Kannada–English
 * dictionary by V. Krishna) for Kannada words, which Wiktionary has few of.
 */
const TIMEOUT_MS = 8000;
const MAX_WORD = 60;
const MOST_LANGUAGES = 3;
const MOST_KINDS = 5;
const MOST_MEANINGS = 5;
const MOST_STEMS = 5;
// Wiktionary turns away programs that don't say what they are
const USER_AGENT = 'library-dictionary/1.0';
const KEEP = 500;
const known = new Map(); // answers given since the server started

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
    const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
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
    .trim()
    .replace(/\s*:$/, '');

// "plural of <b>hypothesis</b>" → hypothesis
const baseForm = (html) => {
    const link = String(html).match(/form-of-definition-link[\s\S]*?title="([^"]+)"/);
    return link ? plain(link[1]) : '';
};

/** Its entries; one that is only a form of another word ("plural of hypothesis") has that word as base. */
async function wiktionaryPage(word) {
    let page;
    try {
        page = await getJson(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word.replace(/ /g, '_'))}`);
    } catch (error) {
        if (isKannada(word)) throw error;
        return wiktionaryCopy(word);
    }
    return Object.values(page || {}).flat()
        .filter((part) => part.language && part.language !== 'Translingual')
        .map((part) => {
            const senses = (part.definitions || [])
                .map(({ definition }) => ({ text: plain(definition), base: baseForm(definition) }))
                .filter(({ text }) => text);
            return entryOf(word, part.language, part.partOfSpeech, senses);
        })
        .filter((entry) => entry.meanings.length);
}

const entryOf = (word, language, kind, senses) => {
    const own = senses.filter(({ base }) => !base || base === word);
    return {
        word,
        language,
        kind: kind || '',
        meanings: (own.length ? own : senses).map(({ text }) => text).slice(0, MOST_MEANINGS),
        source: 'wiktionary',
        base: own.length ? '' : senses[0]?.base || '',
    };
};

/** Words from a copy of Wiktionary, for when Wiktionary itself does not answer. */
async function wiktionaryCopy(word) {
    const page = await getJson(`https://freedictionaryapi.com/api/v1/entries/all/${encodeURIComponent(word)}`);
    return (page?.entries || [])
        .map((entry) => entryOf(word, entry.language?.name || 'English', entry.partOfSpeech, (entry.senses || []).map(({ definition, tags }) => ({
            text: plain(definition),
            base: tags?.some((tag) => ['form of', 'alt of'].includes(tag)) ? plain(definition).replace(/[.;:(].*$/, '').split(' of ').pop().trim() : '',
        }))))
        .filter((entry) => entry.meanings.length);
}

async function wiktionary(word, language) {
    const lower = word.toLowerCase();
    let found = await wiktionaryPage(lower);
    if (lower !== word) {
        // "House" may only begin a sentence, while "Neolithic" is a word of its own: the one with more to say goes first
        const written = await wiktionaryPage(word);
        const size = (entries) => entries.reduce((sum, entry) => sum + entry.meanings.length, 0);
        found = size(written) > size(found) ? [...written, ...found] : [...found, ...written];
    }
    // An English word's own meaning only; a word that isn't English in the languages that have it
    const languages = [...new Set(found.map((entry) => entry.language))];
    const wanted = language || (languages.includes('English') ? 'English' : '');
    const keep = wanted ? [wanted] : languages.slice(0, MOST_LANGUAGES);
    const entries = found.filter((entry) => keep.includes(entry.language));

    // "ran" only says it is the past of "run": the meanings of "run" are what is wanted, with that as a note
    const form = entries.find((entry) => entry.base);
    let all = entries;
    if (form) {
        const more = (await wiktionaryPage(form.base).catch(() => []))
            .filter((entry) => entry.language === form.language && !entry.base);
        if (more.length) {
            more[0] = { ...more[0], note: form.meanings[0] };
            const own = entries.filter((entry) => !entry.base);
            all = entries[0] === form ? [...more, ...own] : [...own, ...more];
        }
    }
    return all.slice(0, MOST_KINDS).map(({ base, ...entry }) => entry);
}

/**
 * Alar finds words that sound alike, so only the ones spelled the same are kept. A word it lists more than
 * once has unrelated meanings (ಕವಿ: a cover, an elephant, a poet), so each stays an entry of its own.
 */
async function alar(word) {
    const answer = await getJson(`https://alar.ink/api/dictionary/kannada/english/${encodeURIComponent(word)}`);
    const entries = (answer?.data?.entries || [])
        .filter((entry) => (entry.content || []).some((text) => cleanWord(text) === word))
        .map((entry) => {
            const relations = entry.relations || [];
            const texts = relations.map((meaning) => plain(meaning.content?.[0])).filter(Boolean);
            // "= ಮಾಡ1" points to another entry; one that begins in Kannada is a saying, not a meaning
            const own = texts.filter((text) => !text.startsWith('=') && !isKannada(text[0]));
            return {
                word, language: 'Kannada', kind: relations[0]?.relation?.types?.[0] || '', source: 'alar',
                meanings: (own.length ? own : texts).slice(0, MOST_MEANINGS), weak: !own.length,
            };
        })
        .filter((entry) => entry.meanings.length);
    return entries.some((entry) => !entry.weak) ? entries.filter((entry) => !entry.weak) : entries;
}

// Kannada words carry their case, number and tense at the end; dictionaries list them without.
const NOUN_CASES = '(?:ನ್ನು|ಲ್ಲಿ|ಿಂದ|ಿಗೆ|ು|)';
const KANNADA_ENDINGS = [
    [/ಗಳ(?:ನ್ನು|ಲ್ಲಿ|ಿಂದ|ಿಗೆ|ು|)$/, ['', 'ು'], 'noun'],          // ಪುಸ್ತಕಗಳಲ್ಲಿ → ಪುಸ್ತಕ
    [/(?:ದಲ್ಲಿ|ದಿಂದ|ವನ್ನು|ಕ್ಕೆ|ವು|ದ)$/, [''], 'noun'],             // ಪುಸ್ತಕದಲ್ಲಿ → ಪುಸ್ತಕ
    [/(?:ಯನ್ನು|ಯಲ್ಲಿ|ಯಿಂದ|ಯು|ಯ|ಗೆ)$/, [''], 'noun'],              // ಮನೆಯಲ್ಲಿ → ಮನೆ
    [/ಿನ(?:ಲ್ಲಿ|ಿಂದ|)$/, ['ು'], 'noun'],                           // ಊರಿನಲ್ಲಿ → ಊರು
    [/(?:ಿಗೆ|ನ್ನು|ಲ್ಲಿ|ಿಂದ)$/, ['ು', ''], 'noun'],                  // ಊರಿಗೆ → ಊರು
    [new RegExp(`[ನರ]${NOUN_CASES}$`), [''], 'noun'],               // ಹುಡುಗನಿಗೆ → ಹುಡುಗ
    [/ಯು(?:ತ್ತ|ವ).*$/, [''], 'verb'],                               // ಬರೆಯುತ್ತಾನೆ → ಬರೆ
    [/ು(?:ತ್ತ|ವ).*$/, ['ು'], 'verb'],                               // ಮಾಡುತ್ತಾನೆ → ಮಾಡು
    [/ಿ(?:ದ.*|)$/, ['ು'], 'verb'],                                  // ಮಾಡಿದನು → ಮಾಡು
    [/ದ(?:ನು|ಳು|ರು|ೆನು|ೆವು|ಿತು)$/, [''], 'verb'],                   // ಬರೆದನು → ಬರೆ
    [/ಲು$/, ['ು', ''], 'verb'],                                     // ಮಾಡಲು → ಮಾಡು
    [/(?:ಬೇಕು|ಬೇಕಾ.*|ಬಹುದು|ಬಾರದು|ಬೇಡ)$/, ['ು', ''], 'verb'], // ಮಾಡಬೇಕು → ಮಾಡು
    [/ಯ(?:ಬೇಕು|ಬೇಕಾ.*|ಬಹುದು|ಬಾರದು|ಬೇಡ|ಲಿಲ್ಲ)$/, [''], 'verb'], // ಬರೆಯಬೇಕು → ಬರೆ
    [/ಲಿಲ್ಲ$/, ['ು'], 'verb'],                              // ಮಾಡಲಿಲ್ಲ → ಮಾಡು
    [/ದುಕೊ(?:ಳ್ಳ|ಂಡ|ಳ್ಳು).*$/, [''], 'verb'],               // ತಿಳಿದುಕೊಂಡನು → ತಿಳಿ
    [/ಿಕೊ(?:ಳ್ಳ|ಂಡ|ಳ್ಳು).*$/, ['ು'], 'verb'],              // ಮಾಡಿಕೊಂಡನು → ಮಾಡು
];

// Past tenses that aren't made from the listed form: ಹೋದನು, ಬಂದಿದ್ದರು, ಕೊಟ್ಟು
const PAST = {
    ಹೋದ: 'ಹೋಗು', ಹೋಯಿ: 'ಹೋಗು', ಆದ: 'ಆಗು', ಆಯಿ: 'ಆಗು', ಬಂದ: 'ಬರು', ತಂದ: 'ತರು', ಇದ್ದ: 'ಇರು', ಎಂದ: 'ಎನ್ನು', ತಿಂದ: 'ತಿನ್ನು',
    ಕೊಂದ: 'ಕೊಲ್ಲು', ನಿಂತ: 'ನಿಲ್ಲು', ಗೆದ್ದ: 'ಗೆಲ್ಲು', ಬಿದ್ದ: 'ಬೀಳು', ಎದ್ದ: 'ಏಳು', ಕಂಡ: 'ಕಾಣು', ಕೊಂಡ: 'ಕೊಳ್ಳು', ಉಂಡ: 'ಉಣ್ಣು',
    ಕೊಟ್ಟ: 'ಕೊಡು', ಬಿಟ್ಟ: 'ಬಿಡು', ಇಟ್ಟ: 'ಇಡು', ಸುಟ್ಟ: 'ಸುಡು', ಪಟ್ಟ: 'ಪಡು', ಸತ್ತ: 'ಸಾಯು', ಅತ್ತ: 'ಅಳು', ಹೊತ್ತ: 'ಹೊರು',
};
const PAST_ENDINGS = '(?:ನು|ಳು|ರು|ೆನು|ೆವು|ಿತು|ವು|ು|ಿ.*|ಾಗ|)$';
const pastOf = (word) => Object.keys(PAST).find((past) => new RegExp(`^${past}${PAST_ENDINGS}`).test(word));

// Pronouns change at the start too: ಅವನಿಗೆ, ನನ್ನ, ನಮಗೆ
const PRONOUNS = [
    [/^ಅವನ/, 'ಅವನು'], [/^ಅವಳ/, 'ಅವಳು'], [/^ಅವರ/, 'ಅವರು'], [/^ಇವನ/, 'ಇವನು'], [/^ಇವಳ/, 'ಇವಳು'], [/^ಇವರ/, 'ಇವರು'],
    [/^ನನ(?:್ನ|ಗೆ)/, 'ನಾನು'], [/^ನಿನ(?:್ನ|ಗೆ)/, 'ನೀನು'], [/^ನಮ(?:್ಮ|ಗೆ)/, 'ನಾವು'], [/^ನಿಮ(?:್ಮ|ಗೆ)/, 'ನೀವು'],
    [/^ತನ(?:್ನ|ಗೆ)/, 'ತಾನು'], [/^ತಮ(?:್ಮ|ಗೆ)(?!$)/, 'ತಾವು'], [/^ಅದ(?:ರ|ನ್ನ|ಕ್ಕೆ)/, 'ಅದು'], [/^ಇದ(?:ರ|ನ್ನ|ಕ್ಕೆ)/, 'ಇದು'], [/^ಯಾರ(?:ಿ|ನ|$)/, 'ಯಾರು'],
];
const CASES = /^(?:|ು|ೂ|ೇ|ಿಗೆ|ನ್ನು|ಲ್ಲಿ|ಿಂದ|ಿಗಾಗಿ|ೊಂದಿಗೆ|ೊಡನೆ|ೆ|ಲ್ಲಿಯೂ)$/;
const pronounOf = (word) => PRONOUNS.find(([start, listed]) => {
    const match = word.match(start);
    return match && listed !== word && CASES.test(word.slice(match[0].length));
})?.[1];

/** The forms a Kannada word may be listed under, the likeliest first: [[form, 'noun' | 'verb']]. */
const stemsOf = (word) => {
    const words = [word];
    if (/[ೂೇ]$/.test(word)) words.push(word.slice(0, -1), `${word.slice(0, -1)}ು`); // ಮನೆಯೂ, ಅವನೇ
    const past = pastOf(word);
    const stems = new Map();
    const add = (stem, kind) => stem !== word && !stems.has(stem) && stems.set(stem, kind);
    if (past) add(PAST[past], 'verb');
    words.slice(1).forEach((form) => add(form, ''));
    words.forEach((form) => KANNADA_ENDINGS.forEach(([ending, replacements, kind]) => {
        const root = form.replace(ending, '');
        if (root === form || [...root].length < 2) return;
        replacements.forEach((end) => add(root + end, kind));
    }));
    return [...stems].slice(0, 8);
};
const kannadaStems = (word) => stemsOf(word).map(([stem]) => stem);

/** Both dictionaries on one Kannada word. Wiktionary comes first: it has few, with their everyday meaning. */
async function kannadaWord(word, kind = '') {
    const [long, short] = await Promise.allSettled([alar(word), wiktionary(word, 'Kannada')]);
    if (long.status === 'rejected' && short.status === 'rejected') throw long.reason;
    const isKind = (entry) => !kind || entry.kind.toLowerCase().includes(kind);
    const all = [...(short.value || []), ...(long.value || [])];
    return [...all.filter(isKind), ...all.filter((entry) => !isKind(entry))];
}

async function kannada(word) {
    const pronoun = pronounOf(word);
    const candidates = word.includes(' ') ? [] : pronoun ? [[pronoun, '']] : stemsOf(word).slice(0, MOST_STEMS);
    const [exact, ...others] = await Promise.allSettled([kannadaWord(word), ...candidates.map(([stem, kind]) => kannadaWord(stem, kind))]);
    if ([exact, ...others].every((one) => one.status === 'rejected')) throw exact.reason;
    const own = exact.value || [];
    const stem = others.map((one) => one.value || []).find((entries) => entries.some((entry) => !entry.weak)) || [];
    // ಊರಿಗೆ is a sweet of that name, but far more often "to the town"
    const inflected = pronoun || /ಿಗೆ$/.test(word) || own.every((entry) => entry.weak);
    const entries = inflected && stem.length ? [...stem, ...own.filter((entry) => !entry.weak)] : own;
    const said = new Set();
    return entries
        .filter(({ word: listed, meanings }) => !said.has(`${listed}:${meanings[0]}`) && said.add(`${listed}:${meanings[0]}`))
        .slice(0, MOST_KINDS + 1)
        .map(({ weak, ...entry }) => entry);
}

/**
 * { word, entries: [{ word, language, kind, meanings, source, note? }] }; no entries when it isn't in the
 * dictionaries. note says which form of the listed word was asked for: "simple past of run".
 */
async function lookUp(value) {
    const word = cleanWord(value);
    if (!word) return { word: '', entries: [] };
    if (!known.has(word)) {
        let entries = await (isKannada(word) ? kannada(word) : wiktionary(word));
        // proto-historic is listed as protohistoric
        if (!entries.length && word.includes('-')) entries = await wiktionary(word.replace(/-/g, ''));
        known.set(word, entries);
        if (known.size > KEEP) known.delete(known.keys().next().value);
    }
    return { word, entries: known.get(word) };
}

module.exports = { lookUp, cleanWord, kannadaStems, plain };
