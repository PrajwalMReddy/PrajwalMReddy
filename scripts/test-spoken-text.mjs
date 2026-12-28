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
check('language', ['Hello', 'ಮರ', 'नमस्ते', 'வணக்கம்', '你好', '1999'].map(voiceLanguage), ['en', 'kn', 'kn', 'kn', null, 'en']);
const inKannada = (cases) => [Object.keys(cases).map((text) => forVoice(text, 'kn')), Object.values(cases)];
check('Hindi as it is said', ...inKannada({ 'मेरा नाम राम है।': 'ಮೇರಾ ನಾಮ್ ರಾಮ್ ಹೈ.', 'घर लड़का ज़मीन मित्र भारतीय १९': 'ಘರ್ ಲಡ್ಕಾ ಜಮೀನ್ ಮಿತ್ರ ಭಾರ್ತೀಯ ಒಂದು ಒಂಬತ್ತು' }));
check('Sanskrit keeps its vowels', ...inKannada({ 'रामः वनं गच्छति।': 'ರಾಮಃ ವನಂ ಗಚ್ಛತಿ.' }));
check('Tamil, soft and hard', ...inKannada({ 'தமிழ் நாடு அங்கே பாட்டு வெற்றி': 'ತಮಿಳ್ ನಾಡು ಅಂಗೇ ಪಾಟ್ಟು ವೆತ್ತಿ' }));
check('other Indian scripts', ...inKannada({ 'తెలుగు భాష': 'ತೆಲುಗು ಭಾಷ', 'അവൻ കേരളം എന്റെ': 'ಅವನ್ ಕೇರಳಂ ಎಣ್ಟೆ', 'ਸ਼ਹਿਰ ਪੱਕਾ': 'ಶಹಿರ್ ಪಕ್ಕಾ', 'আমার ঘর': 'ಆಮಾರ್ ಘರ್', 'ગુજરાત': 'ಗುಜ್ರಾತ್', 'ଭାରତର': 'ಭಾರತರ' }));
check('a Hindi page', read(book({ 1: ['मेरा नाम राम है। यह मेरा घर है।'] }), 1), ['मेरा नाम राम है।', 'यह मेरा घर है।']);
check('Kannada figures', forVoice('೧೯ ಮರ 20', 'kn'), 'ಒಂದು ಒಂಬತ್ತು ಮರ ಎರಡು ಸೊನ್ನೆ');
check('references', read(book({ 1: ['It is slow [11], as in [3, 7].'] }), 1), ['It is slow, as in.']);
check('capitals', [forVoice('CITIES AND MEMORY', 'en'), forVoice('The USA won.', 'en')], ['Cities And Memory', 'The USA won.']);

// Lines with a place and size of their own: [text, y, size, x], several to a line as [[…], …]
const page = (...lines) => toLines(lines.flatMap((line) => (Array.isArray(line[0]) ? line : [line]).map(([str, y, size = 10, x = 50, turned], k, all) => ({
    str, width: str.length * 5, hasEOL: k === all.length - 1, transform: turned ? [0, size, -size, 0, x, y] : [size, 0, 0, size, x, y],
}))));
const body = (from, count) => Array.from({ length: count }, (_, i) => [`Plain words are on line ${'abcdefghijklmnopqrst'[i]} here.`, from - i * 12]);
const article = new Map([
    [1, page(...body(700, 8), [['A claim', 604], ['3', 608, 6, 90], [' that holds (Smith 2001; see also Rao and Sak, 2017, p. 4).', 604]], ['See e.g. Fig. 2 and https://a.org/b now.', 592], ['3 A note on the claim, which goes', 100, 8], ['on for a second line.', 90, 8])],
    [2, page(...body(700, 8), ['Table 1: What was found', 580], ['North 12 14.5 88 91 South 3 4 5 6', 540], ['log price index', 400, 14, 20, true], ['y = a + bx', 500], ['2.1 Results', 470, 12], ['They were good.', 450])],
    [3, page(...body(700, 8), ['References', 580, 12], ['Smith, J. 2001. A book. London.', 560], ['Rao, K. and Sak, H. 2017. Another.', 548], ['Appendix', 500, 12], ['More to hear.', 480])],
]);
const heard = (n) => sentencesOf(article, n, findRepeats(article)).map(({ text, language }) => forVoice(text, language)).filter((text) => !text.startsWith('Plain words'));
check('no notes, their marks, sources or addresses', heard(1), ['A claim that holds.', 'See for example, Figure 2 and now.']);
check('no tables, captions, turned text or equations', heard(2), ['Results', 'They were good.']);
check('no list of sources, but what follows it', heard(3), ['Appendix', 'More to hear.']);
check('a sentence that begins with a table', read(book({ 1: ['They use local', 'tables. This works.'] }), 1), ['They use local tables.', 'This works.']);
check('a running header, on its first page too', ['4 THE ROAD TO OXIANA PT.', 'I THE ROAD TO OXIANA 5', '20 The Indianized States of Asia'].map((header) => read(new Map([[1, page([header, 720, /[a-z]/.test(header) ? 9 : 12], ...body(700, 6), ['It ends.', 628])]]), 1)[0].slice(0, 11)), Array(3).fill('Plain words'));
const titled = new Map([
    [1, page(['Edited by A. Vella', 240, 15], ['The States', 426, 36], ['of Asia', 382, 36])],
    [2, page(['THE STATES OF ASIA', 553, 8], ['Price', 115, 18])],
    ...[3, 4, 5].map((n) => [n, page(['THE STATES OF ASIA', 720, 8], ...body(700, 8))]),
]);
check('a cover is read from the top', read(titled, 1), ['The States of Asia', 'Edited by A. Vella']);
check('a title page that is like the headers', [read(titled, 2)[0], read(titled, 3)[0].slice(0, 11)], ['THE STATES OF ASIA', 'Plain words']);
check('years and names stay', read(book({ 1: ['In March (March 2009) he left, in 1920, aged 45.'] }), 1), ['In March (March 2009) he left, in 1920, aged 45.']);
check('contents are not read', read(new Map([[1, page(...Array.from({ length: 9 }, (_, i) => [`Chapter about things ${i + 10}`, 700 - i * 12]))]]), 1), []);

console.log(`Spoken text: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
