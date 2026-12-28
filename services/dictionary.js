/**
 * Word meanings. In English: Wiktionary for words of any language, and Alar (alar.ink, the Kannada–English
 * dictionary by V. Krishna) for Kannada words, which Wiktionary has few of. In Kannada: the two dictionaries of
 * kannadaDictionaries.js, then the Kannada Wiktionary, which explains Kannada and English words.
 *
 * An answer is all from one dictionary, the best for that word: the first, in the order of preference, that
 * explains it in more than a word or two without leaving out what a briefer one before it says, or else the first
 * that has it.
 *
 * missed(), given to the functions here, is called when a dictionary could not be asked: the answer may lack
 * something, so it is given but not kept.
 */
const kannadaDictionaries = require('./kannadaDictionaries');
const { keyOf } = kannadaDictionaries;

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

const SHORT_FOR = /^(?:abbreviation|initialism|acronym|clipping|short(?:ening|ened)?) (?:for|form|of)\b/i;

async function wiktionary(word, missed, language) {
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
    let entries = found.filter((entry) => keep.includes(entry.language));
    // ಜನ, a word of its own, is also short for ಜನವರಿ
    if (entries.some((entry) => !entry.base)) entries = entries.filter((entry) => !(entry.base && SHORT_FOR.test(entry.meanings[0])));

    // "ran" only says it is the past of "run": the meanings of "run" are what is wanted, with that as a note
    const form = entries.find((entry) => entry.base);
    let all = entries;
    if (form) {
        const more = (await wiktionaryPage(form.base).catch(() => { missed(); return []; }))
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
    [/ದುಕೊ(?:ಳ್ಳ|ಂಡ|ಳ್ಳು).*$|ದುಕೋ$/, [''], 'verb'],               // ತಿಳಿದುಕೊಂಡನು → ತಿಳಿ
    [/ಿಕೊ(?:ಳ್ಳ|ಂಡ|ಳ್ಳು).*$|ಿಕೋ$/, ['ು'], 'verb'],              // ಮಾಡಿಕೊಂಡನು → ಮಾಡು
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
const CASES = /^(?:|ು|ೂ|ೇ|ಿಗೆ|ನ್ನು|ಲ್ಲಿ|ಿಂದ|ಿಗಾಗಿ|ೊಂದಿಗೆ|ೊಡನೆ|ೆ|ಲ್ಲಿಯೂ|ದು|ದೂ|ದೇ)$/;
const pronounOf = (word) => PRONOUNS.find(([start, listed]) => {
    const match = word.match(start);
    return match && listed !== word && CASES.test(word.slice(match[0].length));
})?.[1];

/** The forms a Kannada word may be listed under, the likeliest first: [[form, 'noun' | 'verb']]. */
const stemsOf = (word) => {
    const words = [word];
    if (/[ೂೇ]$/.test(word)) words.push(word.slice(0, -1), `${word.slice(0, -1)}ು`); // ಮನೆಯೂ, ಅವನೇ
    if (/ೋ$/.test(word)) words.push(`${word.slice(0, -1)}ೆ`, `${word.slice(0, -1)}ು`); // ಯಾಕೋ, ಯಾರೋ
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

const wordsOf = (entries) => entries.flatMap(({ meanings }) => meanings).join(' ').match(/[\p{L}\p{M}]+/gu) || [];
const explains = (entries) => wordsOf(entries).length > 2;
/** Whether it has all that a brief answer says; only known when both are in Kannada. */
const covers = (entries, brief) => {
    const said = wordsOf(entries);
    return !said.some(isKannada) || wordsOf(brief).every((one) => said.includes(one));
};

/** The best answer of dictionaries in order of preference, each a function that asks one. */
async function bestOf(dictionaries, missed) {
    let brief = [];
    let problem; // that the last one asked had: with it, nothing found doesn't mean there is nothing
    for (const ask of dictionaries) {
        problem = null;
        try {
            const entries = await ask();
            if (explains(entries) && covers(entries, brief)) return entries;
            if (!brief.length) brief = entries;
        } catch (error) {
            problem = error;
            missed();
        }
    }
    if (problem && !brief.length) throw problem;
    return brief;
}

const COMMON_WORDS = ['with', 'from', 'that', 'this', 'which', 'used', 'something', 'someone', 'person', 'thing', 'form', 'kind', 'being', 'state'];
const wordsIn = (texts) => new Set((texts.join(' ').toLowerCase().match(/[a-z]{3,}/g) || []).filter((one) => !COMMON_WORDS.includes(one)));

/**
 * The better dictionary on one Kannada word: Alar, which mostly has the fuller entries, or Wiktionary.
 * Wiktionary has the everyday meaning, so Alar's entry that shares it goes first: ಕವಿ is a poet before an elephant.
 */
async function kannadaWord(word, missed, kind = '') {
    const [long, short] = await Promise.allSettled([alar(word), wiktionary(word, missed, 'Kannada')]);
    if (long.status === 'rejected' || short.status === 'rejected') missed();
    if (long.status === 'rejected' && short.status === 'rejected') throw long.reason;
    const isKind = (entry) => !kind || entry.kind.toLowerCase().includes(kind);
    const full = long.value || [];
    const brief = short.value || [];
    const everyday = wordsIn(brief.map((entry) => entry.meanings[0]));
    // How far it is from the everyday meaning: another kind of word, and how late that meaning comes
    const distance = (entry) => {
        const at = entry.meanings.findIndex((text) => [...wordsIn([text])].some((one) => everyday.has(one)));
        const sameKind = brief.some((one) => one.kind.toLowerCase() === entry.kind.toLowerCase());
        return at < 0 ? 2 * MOST_MEANINGS : at + (sameKind ? 0 : MOST_MEANINGS);
    };
    const sorted = [...full].sort((a, b) => distance(a) - distance(b));
    const listed = full.some((entry) => !entry.weak);
    const all = (listed && explains(sorted)) || !brief.length || (listed && !explains(brief)) ? sorted : brief;
    return [...all.filter(isKind), ...all.filter((entry) => !isKind(entry))];
}

async function kannada(word, missed) {
    const pronoun = pronounOf(word);
    const candidates = word.includes(' ') ? [] : pronoun ? [[pronoun, '']] : stemsOf(word).slice(0, MOST_STEMS);
    const [exact, ...others] = await Promise.allSettled([kannadaWord(word, missed), ...candidates.map(([stem, kind]) => kannadaWord(stem, missed, kind))]);
    if ([exact, ...others].every((one) => one.status === 'rejected')) throw exact.reason;
    const own = exact.value || [];
    const stem = others.map((one) => one.value || []).find((entries) => entries.some((entry) => !entry.weak)) || [];
    // ಊರಿಗೆ is a sweet of that name, but far more often "to the town"
    const inflected = pronoun || /ಿಗೆ$/.test(word) || own.every((entry) => entry.weak);
    const entries = inflected && stem.length ? [...stem, ...own.filter((entry) => !entry.weak)] : own;
    const said = new Set();
    return entries
        .filter(({ source }) => source === entries[0].source)
        .filter(({ word: listed, meanings }) => !said.has(`${listed}:${meanings[0]}`) && said.add(`${listed}:${meanings[0]}`))
        .slice(0, MOST_KINDS + 1)
        .map(({ weak, ...entry }) => entry);
}

// The headings of the Kannada Wiktionary are written as ===ನಾಮಪದ=== or {{-ನಾಮಪದ-}}
const HEADING = /^(?:=+\s*(.+?)\s*=+|\{\{-(.+?)-\}\})\s*$/;
const KANNADA_KIND = /^(?:.*(?:ನಾಮ|ಕ್ರಿಯಾ|ಗುಣ)ಪದ|.*ವಾಚಕ|.*ವಿಶೇಷಣ|.*ಅವ್ಯಯ|ಸರ್ವನಾಮ)$/;
const plainWikitext = (text) => plain(text
    .replace(/<ref[\s\S]*?(?:<\/ref>|\/>)/g, '')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'{2,}/g, ''))
    .replace(/\s*,[\s,]*/g, ', ')
    .replace(/^[\s,]+|[\s,]+$/g, '');

/** The entries of a page of the Kannada Wiktionary, from its wikitext. */
function readKannadaPage(word, wikitext) {
    const entries = [];
    let entry = null;
    for (const line of String(wikitext || '').split('\n')) {
        const heading = line.trim().match(HEADING);
        if (heading) {
            const kind = plainWikitext(heading[1] || heading[2]);
            entry = KANNADA_KIND.test(kind) ? { word, language: isKannada(word) ? 'Kannada' : 'English', kind, meanings: [], source: 'kn-wiktionary' } : null;
            if (entry) entries.push(entry);
        } else if (entry && /^#(?![#:*])/.test(line)) {
            const meaning = plainWikitext(line.slice(1));
            if (isKannada(meaning) && meaning !== word) entry.meanings.push(meaning);
        }
    }
    return entries.filter(({ meanings }) => meanings.length).map((one) => ({ ...one, meanings: one.meanings.slice(0, MOST_MEANINGS) }));
}

/** What the first of these words that the Kannada Wiktionary has means. words: [[word, 'noun' | 'verb' | '']] */
async function firstInKannada(words) {
    const query = new URLSearchParams({
        action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: 1, format: 'json', formatversion: 2,
        titles: [...new Set(words.map(([word]) => word))].join('|'),
    });
    const answer = await getJson(`https://kn.wiktionary.org/w/api.php?${query}`);
    const pages = new Map((answer?.query?.pages || []).map((page) => [page.title, page.revisions?.[0]?.slots?.main?.content]));
    const target = new Map((answer?.query?.redirects || []).map(({ from, to }) => [from, to]));
    for (const [word, kind] of words) {
        const title = target.get(word) || word;
        const entries = readKannadaPage(title, pages.get(title));
        const isKind = (entry) => !kind || entry.kind.endsWith(kind === 'verb' ? 'ಕ್ರಿಯಾಪದ' : 'ನಾಮಪದ');
        if (entries.length) return [...entries.filter(isKind), ...entries.filter((entry) => !isKind(entry))].slice(0, MOST_KINDS);
    }
    return [];
}

// A meaning that says to do something is a verb's: ಪಲಾಯನ ಮಾಡು
const isVerbMeaning = (text) => /(?:ಸು|ಡು|ಗು|ಳ್ಳು|ಲ್ಲು)$/.test(text.split(/[;,]/)[0]);

/** What the first of these words that the dictionaries written in Kannada have means. */
async function firstWrittenInKannada(words) {
    for (const [word, kind] of words) {
        const entries = await kannadaDictionaries.findKannadaMeanings(word);
        // They don't say what kind of word a Kannada one is, and ಓಡಿದನು comes from ಓಡು, "run", not ಓಡು, "potsherd"
        const verbs = kind === 'verb' ? entries.filter(({ meanings }) => isVerbMeaning(meanings[0])) : [];
        const sorted = [...verbs, ...entries.filter((entry) => !verbs.includes(entry))];
        // With nothing to tell them apart, its entries are one list
        if (sorted.length && sorted.every((entry) => !entry.kind)) return [{ ...sorted[0], meanings: [...new Set(sorted.flatMap(({ meanings }) => meanings))] }];
        if (sorted.length) return sorted.slice(0, MOST_KINDS);
    }
    return [];
}

/** Meanings in Kannada, or those in English when none are better. */
async function inKannada(word, missed) {
    if (isKannada(word)) {
        const pronoun = pronounOf(word);
        const stems = word.includes(' ') ? [] : pronoun ? [[pronoun, '']] : stemsOf(word);
        const words = pronoun || /ಿಗೆ$/.test(word) ? [...stems, [word, '']] : [[word, ''], ...stems];
        return bestOf([() => firstWrittenInKannada(words), () => firstInKannada(words), () => kannada(word, missed)], missed);
    }
    // Wiktionary knows that "ran" is a form of "run"
    const asked = inEnglish(word, missed);
    const [form] = await asked.catch(() => []);
    const listed = form?.word || word;
    const noted = ([first, ...others]) => (first ? [form?.note && keyOf(first.word) === keyOf(listed) ? { ...first, note: form.note } : first, ...others] : []);
    const written = async () => {
        const [ofListed, own] = await Promise.all([listed, word].map((one) => firstWrittenInKannada([[one, '']])));
        return noted(keyOf(listed) === keyOf(word) ? ofListed : [...ofListed, ...own]).slice(0, MOST_KINDS);
    };
    const words = [...new Set([listed, word.toLowerCase(), word])].map((one) => [one, '']);
    return bestOf([written, async () => noted(await firstInKannada(words)), () => asked], missed);
}

async function inEnglish(word, missed) {
    const entries = await (isKannada(word) ? kannada(word, missed) : wiktionary(word, missed));
    // king's is listed as king, and proto-historic as protohistoric
    const listed = word.replace(/'s?$/, '').replace(/-/g, '');
    return !entries.length && listed !== word ? inEnglish(listed, missed) : entries;
}

/**
 * { word, entries: [{ word, language, kind, meanings, source, note? }] }; no entries when it isn't in the
 * dictionaries. note says which form of the listed word was asked for: "simple past of run".
 * meaningsIn: 'en' or 'kn'. Asked for in Kannada, entries whose source is 'wiktionary' or 'alar' are still in English, and so is any note.
 */
async function lookUp(value, meaningsIn = 'en') {
    const word = cleanWord(value);
    if (!word) return { word: '', entries: [] };
    const key = `${meaningsIn}:${word}`;
    if (!known.has(key)) {
        let partial = false;
        const missed = () => { partial = true; };
        const entries = await (meaningsIn === 'kn' ? inKannada : inEnglish)(word, missed);
        if (partial) return { word, entries, partial };
        known.set(key, entries);
        if (known.size > KEEP) known.delete(known.keys().next().value);
    }
    return { word, entries: known.get(key) };
}

module.exports = { lookUp, cleanWord, kannadaStems, plain, readKannadaPage };
