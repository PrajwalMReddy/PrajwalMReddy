// The sentences read aloud from a PDF (src/utils/spokenText.js).
import { findRepeats, forVoice, sentencesOf, toLines, voiceLanguage } from '../src/utils/spokenText.js';

let passed = 0;
let failed = 0;
const check = (name, actual, expected) => {
    if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
    else { failed += 1; console.log(`  FAIL ${name}: ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`); }
};
// Lines as pdf.js gives them; a line may be several items, and ^ makes it large
const items = (lines) => lines.flatMap((line, i) => [line].flat().map((text, k, all) => {
    const size = text.startsWith('^') ? 20 : 10;
    return { str: text.replace('^', ''), hasEOL: k === all.length - 1, transform: [size, 0, 0, size, 0, 700 - i * 12] };
}));
const book = (pages) => new Map(Object.entries(pages).map(([n, lines]) => [Number(n), toLines(items(lines))]));
const read = (lines, n) => sentencesOf(lines, n, findRepeats(lines)).map(({ text }) => text);

const cities = book({
    11: ['The Great Khan', 'He walks. The story of the gun-', '4'],
    12: ['The Great Khan', 'boat goes on. Mr. Polo met Dr. J. Smith in', 'Venice. All these beauties will al-', ['ready be familiar to the ', '5'], 'visitor.'],
    13: ['The Great Khan', '^Cities and Memory', 'When a man rides', '6'],
    14: ['The Great Khan', 'a long way he tires. Then 1999 came.', '7'],
    15: [],
    16: ['The Great Khan', 'Never.', '9'],
});
check('a word split over two pages', read(cities, 11), ['He walks.', 'The story of the gunboat goes on.']);
check('headers, page numbers, abbreviations, split words', read(cities, 12), ['Mr. Polo met Dr. J. Smith in Venice.', 'All these beauties will already be familiar to the visitor.']);
check('a heading is on its own, and a sentence goes on', read(cities, 13), ['Cities and Memory', 'When a man rides a long way he tires.']);
check('other numbers stay', read(cities, 14), ['Then 1999 came.']);
check('empty page', read(cities, 15), []);
check('last page', read(cities, 16), ['Never.']);

const everything = [11, 12, 13, 14, 16].flatMap((n) => read(cities, n)).join(' ');
check('nothing is read twice', everything.match(/goes on|a long way/g).length, 2);

const [, split] = sentencesOf(cities, 11, findRepeats(cities));
check('where a sentence stands on both pages', split.ranges, [[11, 1, 10, 1, 30], [12, 1, 0, 1, 14]]);

const long = book({ 1: [`${'word after word, '.repeat(60)}end.`] });
const pieces = read(long, 1);
check('long sentences are cut', [pieces.length > 2, pieces.every((text) => text.length <= 280), pieces.join(' ')], [true, true, `${'word after word, '.repeat(60)}end.`]);

const kannada = book({ 1: ['ಒಂದು ಊರಿನಲ್ಲಿ ಒಬ್ಬ ಮುದುಕಿ ಇದ್ದಳು. ಅವಳ ಮನೆಯ'], 2: ['ಮುಂದೆ ಮರ ಇತ್ತು. ಸರಿ.'] });
check('Kannada', [read(kannada, 1), read(kannada, 2)], [['ಒಂದು ಊರಿನಲ್ಲಿ ಒಬ್ಬ ಮುದುಕಿ ಇದ್ದಳು.', 'ಅವಳ ಮನೆಯ ಮುಂದೆ ಮರ ಇತ್ತು.'], ['ಸರಿ.']]);
check('misread letters in a scan', read(book({ 1: ['The cat sat down. ಲಿ ೦. It slept.'] }), 1), ['The cat sat down.', 'It slept.']);
check('ligatures', read(book({ 1: ['The ﬁrst ofﬁce.'] }), 1), ['The first office.']);
check('language', ['Hello', 'ಮರ', 'नमस्ते', '1999'].map(voiceLanguage), ['en', 'kn', null, 'en']);
check('Kannada figures', forVoice('೧೯ ಮರ 20', 'kn'), 'ಒಂದು ಒಂಬತ್ತು ಮರ ಎರಡು ಸೊನ್ನೆ');
check('references', forVoice('It is slow [11], as in [3, 7].', 'en'), 'It is slow, as in.');
check('capitals', [forVoice('CITIES AND MEMORY', 'en'), forVoice('The USA won.', 'en')], ['Cities And Memory', 'The USA won.']);

console.log(`Spoken text: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
