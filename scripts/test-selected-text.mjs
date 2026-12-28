// The bar over text selected in a PDF: tidying the text, dictionary lookups, notes and Library addresses.
import { createRequire } from 'node:module';
import { inPieces, languageOf, tidySelection, wordToLookUp } from '../src/utils/selectedText.js';
import { besideLines, evenLines } from '../src/utils/scannedLines.js';
import { dockAtTop, placeBeside } from '../src/utils/placeBeside.js';
import { translate, translateAll } from '../src/utils/translate.js';
import { findLibraryItem, libraryPath, librarySlug } from '../src/utils/libraryPath.js';

const require = createRequire(import.meta.url);
const { cleanWord, kannadaStems, lookUp, plain, readKannadaPage } = require('../services/dictionary');
const { readMysore, spellings } = require('./build-dictionaries');
const kannadaDictionaries = require('../services/kannadaDictionaries');
let written = {}; // the dictionaries written in Kannada, whose files aren't in git
kannadaDictionaries.findKannadaMeanings = async (word) => (written[word] || []).map((meaning) => ({ word, language: '', kind: '', meanings: [meaning], source: 'written' }));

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
    ['ಬರೆಯುತ್ತಾನೆ', 'ಬರೆ'], ['ಮಾಡಿದನು', 'ಮಾಡು'], ['ಹೋದನು', 'ಹೋಗು'], ['ಬಂದರು', 'ಬರು'], ['ಕೊಟ್ಟಿದ್ದರು', 'ಕೊಡು'], ['ಮಾಡಿಕೋ', 'ಮಾಡು'], ['ತಿಳಿದುಕೋ', 'ತಿಳಿ'], ['ಯಾಕೋ', 'ಯಾಕೆ'], ['ಯಾರೋ', 'ಯಾರು']].filter(([word, stem]) => !kannadaStems(word).includes(stem)), []);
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
const oneDictionary = async (word, everyday) => {
    pages[`https://en.wiktionary.org/api/rest_v1/page/definition/${word}`] = { kn: [{ language: 'Kannada', partOfSpeech: 'Noun', definitions: [{ definition: everyday }] }] };
    return (await lookUp(word)).entries.map(({ source, meanings }) => `${source}: ${meanings[0]}`);
};
alar.ಕವಿ = [alarEntry('ಕವಿ', 'an elephant'), alarEntry('ಕವಿ', 'a poet')];
check('one dictionary only, its everyday meaning first', await oneDictionary('ಕವಿ', 'poet'), ['alar: a poet', 'alar: an elephant']);
check('the other when the first lacks the word', await oneDictionary('ಗಿಣಿ', 'parrot'), ['wiktionary: parrot']);
check('an unknown word', await found('qwxzz'), []);

const wikitext = "==ಕನ್ನಡ==\n===ನಾಮಪದ===\n'''ಜನ'''\n# [[ ಮಂದಿ]],[[ ಜನಗಳು]]\n#: '''ಜನ'''ರು\n# [[]]\n====ಅನುವಾದ====\n* English: [[people]]\n{{-ಕ್ರಿಯಾಪದ-}}\n# [[a|ಹುಟ್ಟು]] = {{x}}ಬರು";
check('meanings in the Kannada Wiktionary', readKannadaPage('ಜನ', wikitext).map(({ kind, meanings }) => [kind, meanings]), [['ನಾಮಪದ', ['ಮಂದಿ, ಜನಗಳು']], ['ಕ್ರಿಯಾಪದ', ['ಹುಟ್ಟು = ಬರು']]]);
check('meanings in Kannada when it has none come in English', (await lookUp('ran', 'kn')).entries.map((entry) => entry.source), ['wiktionary']);
const ownFetch = global.fetch;
global.fetch = async (address) => (address.startsWith('https://kn.wiktionary.org/') ? new Response('', { status: 429 }) : ownFetch(address));
check('a refused Kannada answer is not kept', (await lookUp('ran', 'kn')).partial === undefined && (await lookUp('running', 'kn')).partial, true);
global.fetch = async (address) => (address.startsWith('https://kn.wiktionary.org/')
    ? Response.json({ query: { pages: [{ title: 'ಜನ', revisions: [{ slots: { main: { content: wikitext } } }] }] } }) : ownFetch(address));
check('an inflected word explained in Kannada', (await lookUp('ಜನಗಳನ್ನು', 'kn')).entries.map((entry) => entry.word), ['ಜನ', 'ಜನ']);

global.fetch = async (address) => (address.includes('wiktionary') ? new Response('', { status: 429 }) : ownFetch(address));
check('nor one that lacks a dictionary', await lookUp('ಮನೆಯಿಂದ').then(({ entries, partial }) => [entries.map((entry) => entry.word), partial]), [['ಮನೆ'], true]);

global.fetch = ownFetch;
written = { run: ['ವೇಗವಾಗಿ ಮುಂದೆ ಹೋಗು'], maison: ['ಮನೆ'], ಮನೆ: ['ಬೀಡು'], ಓಡು: ['ಮಡಕೆಯ ಚೂರು', 'ಪಲಾಯನ ಮಾಡು'] };
check('a dictionary written in Kannada comes first', (await lookUp('runs', 'kn')).entries.length === 0 && (await lookUp('Ran', 'kn')).entries.map(({ word, meanings, note }) => [word, meanings[0], note]), [['run', 'ವೇಗವಾಗಿ ಮುಂದೆ ಹೋಗು', 'past of run']]);
pages['https://en.wiktionary.org/api/rest_v1/page/definition/ಮನೆ'] = { kn: [{ language: 'Kannada', partOfSpeech: 'Noun', definitions: [{ definition: 'a building to live in' }] }] };
check('unless it says only a word and another explains', (await lookUp('ಮನೆಯಿಂದ', 'kn')).entries.map(({ source, meanings }) => [source, meanings[0]]), [['wiktionary', 'a building to live in']]);
check('a word is better than none', (await lookUp('maison', 'kn')).entries.map(({ meanings }) => meanings[0]), ['ಮನೆ']);
check('a verb form gives the verb first', (await lookUp('ಓಡಿದನು', 'kn')).entries.map(({ meanings }) => meanings), [['ಪಲಾಯನ ಮಾಡು', 'ಮಡಕೆಯ ಚೂರು']]);
written.ಜನ = ['ಲೋಕ'];
global.fetch = async (address) => (address.startsWith('https://kn.wiktionary.org/')
    ? Response.json({ query: { pages: [{ title: 'ಜನ', revisions: [{ slots: { main: { content: wikitext } } }] }] } }) : ownFetch(address));
check('or the other leaves out what it says', (await lookUp('ಜನದಿಂದ', 'kn')).entries.map(({ source }) => source), ['written']);
global.fetch = ownFetch;
check('English meanings leave it out', await found('ran'), ['run: To move swiftly']);
check('an entry of the Mysore dictionary', readMysore('RAN', 'RAN<br><br><br>RAN<br><br>ಸಂಕ್ಷಿಪ್ತ<br><br>Royal Australian Navy.<br><br>²ran<br>![ರ್ಯಾನ್](x.png)<br><br>ನಾಮವಾಚಕ<br><br>(ಆಡುಮಾತು)<br><br>1.  ದಾರದ<br>    ಲಡಿ: a ran ಲಡಿ.<br>2.  1. ಸುರುಳಿ<br><br>ಪದಗುಚ್ಛ<br><br>x y'), [['ran', 'noun', ['ದಾರದ ಲಡಿ', 'ಸುರುಳಿ']]]);
check('words with two spellings', [spellings('al(l)odial'), spellings('ಅಖಿಲ(ಳ)')], [['alodial', 'allodial'], ['ಅಖಿಲ', 'ಅಖಿಳ']]);

// Google Translate: a list in, a list out
const requests = [];
let refused = '';
global.fetch = async (address, { body }) => {
    const texts = body.getAll('q');
    requests.push([new URL(address).hostname, texts.length]);
    if (address.includes(refused || 'nothing')) return new Response('', { status: 429 });
    return Response.json(texts.map((text) => [text.toUpperCase(), 'en']));
};
check('texts are translated together, in order', [await translateAll(['one', 'two\nlines', 'three'], 'kn'), requests.length], [['ONE', 'TWO\nLINES', 'THREE'], 1]);
check('the same ones are not asked for again', [await translateAll(['one', 'two\nlines', 'three'], 'kn'), requests.length], [['ONE', 'TWO\nLINES', 'THREE'], 1]);
const book = 'A sentence of a book. '.repeat(500).trim();
check('a long text goes in parts and comes back whole', [await translate(book, 'kn') === book.toUpperCase(), requests.length], [true, 4]);
refused = 'googleapis';
check('when one address refuses, the other is asked', [await translate('four', 'kn'), requests.slice(-2).map(([host]) => host)], ['FOUR', ['translate.googleapis.com', 'clients5.google.com']]);
check('and the first is left alone for a while', [await translate('five', 'kn'), requests.slice(-1)[0][0], requests.length], ['FIVE', 'clients5.google.com', 7]);
refused = 'google';
check('when both refuse it fails', await translate('six', 'kn').catch((error) => error.message), 'Google Translate answered 429');

const view = { left: 100, top: 250, right: 1100, bottom: 550 };
const size = { width: 1200, height: 620 };
const at = (left, top, right, bottom) => placeBeside({ left, top, right, bottom }, view, size, 360);
check('the card goes just below the text, centred on it', at(500, 260, 600, 280), { above: false, left: 370, top: 288, maxHeight: 324 });
check('just above it where there is more room', at(500, 400, 600, 420), { above: true, left: 370, bottom: 228, maxHeight: 384 });
check('and stays inside at the sides', [at(100, 260, 120, 280).left, placeBeside({ left: 1150, top: 260, right: 1190, bottom: 280 }, { ...view, right: 1200 }, size, 360).left], [8, 832]);
check('beside the end that can be seen of a selection that scrolled partly away', [at(100, 100, 1100, 300).top, at(100, 400, 1100, 900).bottom], [308, 228]);
check('over a selection that fills the view', at(100, 0, 1100, 900), { above: true, left: 420, bottom: 78, maxHeight: 150 });
check('and is hidden with text out of view', [at(500, 200, 600, 240), at(500, 560, 600, 580), at(0, 0, 0, 0)], [{ hidden: true }, { hidden: true }, { hidden: true }]);
const misplaced = [];
for (const height of [480, 560, 620, 760, 900, 1300]) {
    for (const pdf of [120, 302, 700]) {
        const seen = { ...view, top: 100, bottom: Math.min(height, 100 + pdf) };
        for (let top = seen.top; top + 20 <= seen.bottom; top += 5) {
            const place = placeBeside({ left: 500, top, right: 600, bottom: top + 20 }, seen, { width: 1200, height }, 360);
            const gap = place.above ? top - (height - place.bottom) : place.top - (top + 20);
            const inside = place.above ? height - place.bottom - place.maxHeight >= 0 : place.top + place.maxHeight <= height;
            if (gap !== 8 || !inside || place.left !== 370 || place.maxHeight < 200) misplaced.push([height, pdf, top]);
        }
    }
}
check('in windows of any height it is right beside the word, centred and on screen', misplaced, []);
const phone = { left: 0, top: 60, right: 390, bottom: 700 };
const line = (top) => ({ left: 20, top, right: 200, bottom: top + 20 });
check('on a phone it is at the bottom, and at the top for text down there', [200, 500, 640].map((top) => dockAtTop(line(top), phone, 54)), [false, false, true]);
check('but not when it would cover the phone\'s own menu', dockAtTop({ ...line(120), bottom: 690 }, phone, 54), false);

console.log(`selected text: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
