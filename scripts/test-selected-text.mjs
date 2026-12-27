// The bar over text selected in a PDF: tidying the text, dictionary lookups, notes and Library addresses.
import { createRequire } from 'node:module';
import { inPieces, languageOf, tidySelection, wordToLookUp } from '../src/utils/selectedText.js';
import { besideLines, evenLines } from '../src/utils/scannedLines.js';
import { findLibraryItem, libraryPath, librarySlug } from '../src/utils/libraryPath.js';

const { cleanWord, kannadaStems, lookUp, plain, readKannadaPage } = createRequire(import.meta.url)('../services/dictionary');

let passed = 0;
let failed = 0;
const check = (name, actual, expected = true) => {
    if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
    else { failed += 1; console.log(`  FAIL ${name}: ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`); }
};

check('a word split over two lines is joined', tidySelection('still in the ex-\nploratory stage,\nand  more'), 'still in the exploratory stage, and more');
check('a dash between names stays', tidySelection('Heine-\nGeldern'), 'Heine- Geldern');
check('punctuation is not looked up', wordToLookUp('“exploratory,”'), 'exploratory');
check('a phrase can be looked up', wordToLookUp('in spite of'), 'in spite of');
check('a sentence is not', [wordToLookUp('one two three four five'), wordToLookUp('End. Start')], ['', '']);
check('Kannada vowel signs at the end stay', wordToLookUp('ಮನೆ.'), 'ಮನೆ');
check('language by script', ['ಅವನ ಮನೆ (his)', 'पुस्तक', 'Etienne Patte', '123'].map(languageOf), ['kn', 'hi', 'en', 'en']);
const long = 'One two three. '.repeat(40).trim();
check('pieces keep every word and end at sentences', [inPieces(long, 200).join(' ') === long, inPieces(long, 200).every((p) => p.length <= 200 && p.endsWith('.'))], [true, true]);
check('text without spaces is still cut', inPieces('ಅ'.repeat(450), 200).map((p) => p.length), [200, 200, 50]);

const items = [
    { id: '6b2df4c15afe4d5b83620f16', name: 'The-Indianized-States-of-Southeast-Asia.pdf' },
    { id: 'aaaadf4c15afe4d5b8362000', name: 'What the Buddha Taught.pdf.pdf' },
    { id: 'bbbbdf4c15afe4d5b8362001', name: '???' },
    { id: 'ccccdf4c15afe4d5b8362002', name: 'ಕನ್ನಡ ಪುಸ್ತಕ.pdf' },
];
check('addresses are the name and the end of the id', items.map(librarySlug), [
    'the-indianized-states-of-southeast-asia-620f16', 'what-the-buddha-taught-362000', 'item-362001', 'ಕನ್ನಡ-ಪುಸ್ತಕ-362002']);
check('every address finds its item', items.every((item) => findLibraryItem(decodeURIComponent(libraryPath(item).split('/').pop()), items) === item));
check('so do an old address and one from before a rename', [findLibraryItem(items[0].id, items), findLibraryItem('old-name-620f16', items)].every((item) => item === items[0]));
check('an unknown address finds nothing', findLibraryItem('nothing-ffffff', items), null);

check('only words are looked up', [cleanWord(' “Ran,” '), cleanWord('ಮನೆ\u200c'), cleanWord('<b>'), cleanWord('../x?y=1'), cleanWord('a'.repeat(61))], ['Ran', 'ಮನೆ', 'b', '', '']);
check('Kannada endings come off', [['ಪುಸ್ತಕದಲ್ಲಿ', 'ಪುಸ್ತಕ'], ['ಪುಸ್ತಕಗಳನ್ನು', 'ಪುಸ್ತಕ'], ['ಮನೆಯಲ್ಲಿ', 'ಮನೆ'], ['ಊರಿನಲ್ಲಿ', 'ಊರು'], ['ಹುಡುಗನಿಗೆ', 'ಹುಡುಗ'], ['ಮಾಡುತ್ತಾನೆ', 'ಮಾಡು'],
    ['ಬರೆಯುತ್ತಾನೆ', 'ಬರೆ'], ['ಮಾಡಿದನು', 'ಮಾಡು'], ['ಹೋದನು', 'ಹೋಗು'], ['ಬಂದರು', 'ಬರು'], ['ಕೊಟ್ಟಿದ್ದರು', 'ಕೊಡು']].filter(([word, stem]) => !kannadaStems(word).includes(stem)), []);
check('definitions become plain text', plain('To <a href="/x">read</a> &amp; <i>study</i><dl><dd>quoted</dd></dl>'), 'To read & study');

const page = [[0.1, 0.02, [['Left', 0.1, 0.1], ['line', 0.21, 0.1]]], [0.13, 0.03, [['below', 0.1, 0.2]]], [0.1, 0.02, [['Right', 0.6, 0.2]]]];
const even = evenLines(page);
check('lines on a scanned page meet halfway', Math.abs(even[0][0] + even[0][1] - even[1][0]) < 1e-9 && Math.abs(even[1][0] - 0.125) < 1e-9);
check('their words stay', even.map((line) => line[2]), page.map((line) => line[2]));
check('space beside a line is shared with the next column', besideLines(page)[0].map((n) => Math.round(n * 1000)), [100, 145]);
check('or reaches the edge of the page', besideLines(page)[2].map((n) => Math.round(n * 1000)), [145, 200]);

const part = (language, definition) => ({ partOfSpeech: 'Verb', language, definitions: [{ definition }] });
const pages = {
    'https://en.wiktionary.org/api/rest_v1/page/definition/ran': { en: [part('Translingual', 'A code'), part('English', 'past of <span class="form-of-definition-link"><a title="run">run</a></span>')], nl: [part('Dutch', 'x')] },
    'https://en.wiktionary.org/api/rest_v1/page/definition/run': { en: [part('English', 'To move swiftly')], nl: [part('Dutch', 'x')] },
    'https://en.wiktionary.org/api/rest_v1/page/definition/maison': { fr: [part('French', 'house')] },
};
const alarEntry = (word, text) => ({ content: [word], relations: [{ content: [text], relation: { types: ['noun'] } }] });
const alar = { ಮನೆ: [alarEntry('ಮನೆ', 'a house'), alarEntry('ಮಣೆ', 'a plank')], ಮನೆಯಲ್ಲಿ: [alarEntry('ಮೌನ', 'silence')] };
global.fetch = async (address) => {
    const url = decodeURIComponent(address);
    if (url.startsWith('https://alar.ink/')) return Response.json({ data: { entries: alar[url.split('/').pop()] || [] } });
    return url in pages ? Response.json(pages[url]) : new Response('{}', { status: 404 });
};
const found = async (word) => (await lookUp(word)).entries.map((entry) => `${entry.word}: ${entry.meanings[0]}`);
check('a past tense gives its verb', await found('Ran'), ['run: To move swiftly']);
check('and says which form it is', (await lookUp('ran')).entries[0].note, 'past of run');
check('a plural', kannadaStems('ಮನೆಗಳು').includes('ಮನೆ'));
check('a French word', await found('maison'), ['maison: house']);
check('Kannada words that only sound alike are left out', await found('ಮನೆ'), ['ಮನೆ: a house']);
check('an inflected Kannada word', await found('ಮನೆಯಲ್ಲಿ'), ['ಮನೆ: a house']);
check('an unknown word', await found('qwxzz'), []);

const wikitext = "==ಕನ್ನಡ==\n===ನಾಮಪದ===\n'''ಜನ'''\n# [[ ಮಂದಿ]],[[ ಜನಗಳು]]\n#: '''ಜನ'''ರು\n# [[]]\n====ಅನುವಾದ====\n* English: [[people]]\n{{-ಕ್ರಿಯಾಪದ-}}\n# [[a|ಹುಟ್ಟು]] = {{x}}ಬರು";
check('meanings in the Kannada Wiktionary', readKannadaPage('ಜನ', wikitext).map(({ kind, meanings }) => [kind, meanings]), [['ನಾಮಪದ', ['ಮಂದಿ, ಜನಗಳು']], ['ಕ್ರಿಯಾಪದ', ['ಹುಟ್ಟು = ಬರು']]]);
check('meanings in Kannada when it has none come in English', (await lookUp('ran', 'kn')).entries.map((entry) => entry.source), ['wiktionary']);
const ownFetch = global.fetch;
global.fetch = async (address) => (address.startsWith('https://kn.wiktionary.org/')
    ? Response.json({ query: { pages: [{ title: 'ಜನ', revisions: [{ slots: { main: { content: wikitext } } }] }] } }) : ownFetch(address));
global.fetch = async (address) => (address.startsWith('https://kn.wiktionary.org/') ? new Response('', { status: 429 }) : ownFetch(address));
check('a refused Kannada answer is not kept', (await lookUp('ran', 'kn')).standIn === undefined && (await lookUp('running', 'kn')).standIn, true);
global.fetch = async (address) => (address.startsWith('https://kn.wiktionary.org/')
    ? Response.json({ query: { pages: [{ title: 'ಜನ', revisions: [{ slots: { main: { content: wikitext } } }] }] } }) : ownFetch(address));
check('an inflected word explained in Kannada', (await lookUp('ಜನಗಳನ್ನು', 'kn')).entries.map((entry) => entry.word), ['ಜನ', 'ಜನ']);

console.log(`selected text: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
