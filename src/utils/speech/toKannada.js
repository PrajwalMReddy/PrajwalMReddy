/**
 * Writes the other Indian scripts in Kannada letters, so that the Kannada voice can read them: Hindi, Marathi,
 * Sanskrit, Bengali, Assamese, Punjabi, Gujarati, Odia, Tamil, Telugu and Malayalam. It is the sound that is kept and
 * not the spelling: the vowels that Hindi writes and does not say are dropped, and Tamil's க is said as ka or ga.
 *
 * Unicode gives these scripts one block of 128 each, with the same letter at the same place in all of them.
 */
const BLOCK = 0x80;
const KANNADA = 0x0c80;
const DEVANAGARI = 0x0900;
const BENGALI = 0x0980;
const GURMUKHI = 0x0a00;
const GUJARATI = 0x0a80;
const TAMIL = 0x0b80;

export const INDIAN = /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Oriya}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}]/gu;
const WORD = /[\u0900-\u0963\u0966-\u0d7f\u200c\u200d]+/g;

const C = '[ಕ-ಹ]';
const VOWEL = '[ಾ-ೌ]'; // a vowel's sign
const HALANT = '್';

/* Letters that are not at the same place, or that Kannada or its voice does not have */
const LETTERS = {
    'ज़': 'ज', 'ड़': 'ड', 'ढ़': 'ढ', 'ऩ': 'न', 'ऱ': 'र', 'ऴ': 'ळ', 'ऑ': 'आ', 'ॉ': 'ा', 'ऍ': 'ऎ', 'ॅ': 'ॆ', 'ॐ': 'ओं', 'ँ': 'ं',
    'ৎ': 'ত্', 'ৰ': 'র', 'ৱ': 'ৱ', 'ঁ': 'ং',
    '\u0a38\u0a3c': '\u0a36', '\u0a70': '\u0a02', '\u0a01': '\u0a02', '\u0a74': 'ਇਕ ਓਂਕਾਰ',
    '\u0a8d': '\u0a8e', '\u0ac5': '\u0ac6', 'ઑ': 'આ', 'ૉ': 'ા', 'ઁ': 'ં',
    'ୱ': 'ଵ', 'ୟ': 'ଯ', 'ଁ': 'ଂ',
    'ఁ': 'ం',
    'ന്റ': 'ണ്ട', 'ന്‍റ': 'ണ്ട', 'റ്റ': 'ട്ട', 'ൻറ': 'ണ്ട', 'ൺ': 'ണ്', 'ൻ': 'ന്', 'ർ': 'ര്', 'ൽ': 'ല്', 'ൾ': 'ള്', 'ൿ': 'ക്', 'ൗ': 'ൌ',
};
const IN_KANNADA = { 'ಱ': 'ರ', '\u0cb4': 'ಳ', '\u0ca9': 'ನ', 'ೞ': 'ಳ', 'ೄ': 'ೃ', 'ೠ': 'ಋ' };

/** Sanskrit says every vowel it writes; these are not found in Hindi, or hardly. */
const isSanskrit = (text) => /[ःऽ]|[मतन]्(?=[\s।॥,]|$)/u.test(text) && !/(?:^|\s)(?:है|हैं|का|की|के|में|और|से|को|आहे|आणि|छ)(?=[\s।,]|$)/u.test(text);

/** Hindi's घर is said ghar, and लड़का laṛkā, though they are written ghara and laṛakā. */
function dropUnsaid(word) {
    const sayable = `(?:${C}(?:${HALANT}${C})*${VOWEL}?|[ಅ-ಔ])ಂ?`;
    return word
        .replace(new RegExp(`(${sayable})(${C})$`, 'u'), (all, before, last) => (last === 'ಯ' && /[ಿೀ]$/u.test(before) ? all : `${before}${last}${HALANT}`))
        .replace(new RegExp(`(?<=${sayable})(${C})(?=${C}${VOWEL})`, 'gu'), (letter, _, at, whole) => (whole[at - 1] === HALANT || whole[at - 1] === 'ಂ' ? letter : `${letter}${HALANT}`));
}

/** Tamil has one letter for ka and ga, and so on: it is the softer one after a vowel, or after its nasal. */
function softenTamil(word) {
    const soft = { ಕ: 'ಗ', ಟ: 'ಡ', ತ: 'ದ', ಪ: 'ಬ' };
    return word
        .replace(/ன்ற/gu, 'ந்த').replace(/ற்ற/gu, 'த்த').replace(/ஃ/gu, '')
        .replace(/[\u0b80-\u0bff]/g, (letter) => String.fromCharCode(letter.charCodeAt(0) - TAMIL + KANNADA))
        .replace(/(?<=ಞ್)ಚ/gu, 'ಜ')
        .replace(/(?<!್)ಚ(?!್)/gu, 'ಸ')
        .replace(new RegExp(`(?<=[ಅ-ಔಕ-ಹಾ-ೌ]|[ಙಞಣನಮ\u0ca9]${HALANT})[ಕಟತಪ](?!${HALANT})`, 'gu'), (letter) => soft[letter]);
}

const inVoice = (word) => word.replace(/./gu, (letter) => IN_KANNADA[letter] || letter);

function wordToKannada(word, sanskrit) {
    const first = [...word].find((letter) => letter.charCodeAt(0) < KANNADA || letter.charCodeAt(0) >= KANNADA + BLOCK);
    if (!first) return inVoice(word);
    const block = Math.floor(first.charCodeAt(0) / BLOCK) * BLOCK;
    let written = word.replace(/[\u200c\u200d]/g, '');
    written = Object.entries(LETTERS).reduce((all, [from, to]) => all.replaceAll(from.normalize('NFC'), to), written);
    if (block === GURMUKHI) written = written.replace(/ੱ(.)/gu, `$1੍$1`);
    written = written.replace(/[\u093c\u09bc\u0a3c\u0abc\u0b3c]/g, '');
    if (block === TAMIL) written = softenTamil(written);
    const said = inVoice(written
        .replace(/[\u0900-\u0963\u0966-\u0d7f]/g, (letter) => String.fromCharCode((letter.charCodeAt(0) % BLOCK) + KANNADA)));
    const dropsVowels = [DEVANAGARI, BENGALI, GURMUKHI, GUJARATI].includes(block) && !sanskrit;
    return dropsVowels ? dropUnsaid(said) : said;
}

export function toKannada(text) {
    const written = text.normalize('NFC');
    const sanskrit = isSanskrit(written);
    return written
        .replace(WORD, (word) => wordToKannada(word, sanskrit))
        .replace(/[।॥]/g, '.')
        .replace(/ಙ್(?=[ಕ-ಘ])/gu, 'ಂ')
        .replace(/ಙ/gu, 'ಂಗ');
}
