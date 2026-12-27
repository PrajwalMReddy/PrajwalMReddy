// What a word means, in the language the site is used in: a plain translation, then the dictionaries' entries.
import { lookUpWord } from './libraryApi';
import { languageOf } from './selectedText';
import { translate, translateAll } from './translate';

/** The dictionaries' entries. Those that are only in English are translated when Kannada is wanted. */
async function findEntries(word, language, signal) {
    const { entries } = await lookUpWord(word, language, signal);
    if (language !== 'kn' || entries.every((entry) => entry.source === 'kn-wiktionary')) return entries;
    const meanings = await translateAll(entries.flatMap((entry) => entry.meanings), language, signal);
    let from = 0;
    return entries.map((entry) => {
        const own = meanings.slice(from, from += entry.meanings.length);
        return { ...entry, meanings: [...new Set(own)] };
    });
}

/**
 * { translation, entries, incomplete }. translation is '' for a word already in that language. incomplete: the
 * dictionaries did not answer, and the translation is all there is. Throws when there is nothing to show.
 */
export async function findMeaning(word, language, signal) {
    const [found, translated] = await Promise.allSettled([
        findEntries(word, language, signal),
        languageOf(word) === language ? '' : translate(word, language, signal),
    ]);
    const translation = translated.value && translated.value.toLowerCase() !== word.toLowerCase() ? translated.value : '';
    if (found.status === 'rejected' && !translation) throw found.reason;
    return { translation, entries: found.value || [], incomplete: found.status === 'rejected' };
}

const PAGES = {
    wiktionary: ['Wiktionary', 'https://en.wiktionary.org/wiki/'],
    'kn-wiktionary': ['Wiktionary', 'https://kn.wiktionary.org/wiki/'],
    alar: ['Alar', 'https://alar.ink/dictionary/kannada/english/'],
};

/** The dictionaries' own pages: [{ name, url }] */
export const sourcePages = (entries) => [...new Map(entries.map((entry) => [entry.source, entry.word]))]
    .map(([source, word]) => ({ name: PAGES[source][0], url: PAGES[source][1] + encodeURIComponent(word) }));
