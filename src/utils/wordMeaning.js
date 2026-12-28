// What a word means, in the language the site is used in: the dictionaries' entries, or a translation when they have none.
import { lookUpWord } from './libraryApi';
import { languageOf } from './selectedText';
import { translate, translateAll } from './translate';

// What the dictionaries call the kinds of words → admin.library.selection.kinds
const KINDS = {
    noun: 'noun', 'proper noun': 'noun', name: 'noun', verb: 'verb', adjective: 'adjective', adverb: 'adverb', pronoun: 'pronoun',
    preposition: 'preposition', postposition: 'postposition', conjunction: 'conjunction', interjection: 'interjection',
    particle: 'particle', numeral: 'numeral', number: 'numeral', phrase: 'phrase',
    abbreviation: 'abbreviation', initialism: 'abbreviation', symbol: 'symbol', prefix: 'prefix', suffix: 'suffix',
};

const IN_KANNADA = ['mysore', 'parishat', 'kn-wiktionary'];

/**
 * The dictionaries' entries, all in the language wanted: those that are only in English are translated when
 * Kannada is. kindName: a name in KINDS, when the wording has one. from: the language of a word that is neither
 * English nor Kannada.
 */
async function findEntries(word, language, signal) {
    const { entries } = await lookUpWord(word, language, signal);
    const all = entries.map((entry) => ({
        ...entry,
        kindName: KINDS[entry.kind.toLowerCase()],
        from: ['English', 'Kannada'].includes(entry.language) ? '' : entry.language,
    }));
    if (language !== 'kn') return all;
    const foreign = all.filter((entry) => !IN_KANNADA.includes(entry.source));
    if (!foreign.length) {
        // Only the note, "past of run", is in English; without a translation of it the meanings are still good
        const notes = all.map(({ note }) => note).filter(Boolean);
        const translated = notes.length ? await translateAll(notes, language, signal).catch(() => []) : [];
        return all.map((entry) => (entry.note ? { ...entry, note: translated[notes.indexOf(entry.note)] } : entry));
    }
    const detailsOf = (entry) => ['note', 'from', !entry.kindName && 'kind'].filter((name) => entry[name]);
    const texts = foreign.flatMap((entry) => [...entry.meanings, ...detailsOf(entry).map((name) => entry[name])]);
    const translated = await translateAll(texts, language, signal);
    let at = 0;
    const take = (count) => translated.slice(at, at += count);
    const inKannada = new Map(foreign.map((entry) => {
        const meanings = [...new Set(take(entry.meanings.length))];
        const details = Object.fromEntries(detailsOf(entry).map((name) => [name, take(1)[0]]));
        return [entry, { ...entry, meanings, ...details }];
    }));
    return all.map((entry) => inKannada.get(entry) || entry);
}

/**
 * { entries, translation }. translation is only for a word that isn't in the dictionaries, and '' when it is in
 * that language already or can't be translated. Throws when the dictionaries can't be reached.
 */
export async function findMeaning(word, language, signal) {
    const entries = await findEntries(word, language, signal);
    if (entries.length || languageOf(word) === language) return { entries, translation: '' };
    const translation = await translate(word, language, signal).catch(() => '');
    return { entries, translation: translation.toLowerCase() === word.toLowerCase() ? '' : translation };
}

// Those without a page of their own are only named: admin.library.selection.sources
const PAGES = {
    wiktionary: ['Wiktionary', 'https://en.wiktionary.org/wiki/'],
    'kn-wiktionary': ['Wiktionary', 'https://kn.wiktionary.org/wiki/'],
    alar: ['Alar', 'https://alar.ink/dictionary/kannada/english/'],
};

/** The dictionaries: [{ source, name, url }], without name and url when it has no page for the word. */
export const sourcePages = (entries) => [...new Map(entries.map((entry) => [entry.source, entry.word]))]
    .map(([source, word]) => (PAGES[source] ? { source, name: PAGES[source][0], url: PAGES[source][1] + encodeURIComponent(word) } : { source }));
