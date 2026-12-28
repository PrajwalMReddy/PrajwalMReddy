/**
 * Makes the Kannada dictionaries that services/kannadaDictionaries.js reads, in /dictionaries.
 *   node scripts/build-dictionaries.js <mysore_uni_eng_kn.babylon> <sanxipta-kannaDa-nighaNTu-ka-sa-pa.babylon>
 * Both files are from https://github.com/indic-dict/stardict-kannada. They have no licence for others to use them,
 * so /dictionaries is left out of git, and only the signed-in lookup reads it. Deploys need a copy of the folder.
 * That copy of the Mysore dictionary has few words that begin with F, H, L or P, and not all of those with D.
 */
const fs = require('fs');
const path = require('path');
const { FOLDER, shardOf, keyOf } = require('../services/kannadaDictionaries');

const MOST_MEANINGS = 5;
const KINDS = {
    ನಾಮವಾಚಕ: 'noun', ಗುಣವಾಚಕ: 'adjective', 'ಆಖ್ಯಾತಕ ಗುಣವಾಚಕ': 'adjective', ಕ್ರಿಯಾವಿಶೇಷಣ: 'adverb', ಸರ್ವನಾಮ: 'pronoun',
    ಕ್ರಿಯಾಪದ: 'verb', 'ಸಕರ್ಮಕ ಕ್ರಿಯಾಪದ': 'verb', 'ಅಕರ್ಮಕ ಕ್ರಿಯಾಪದ': 'verb', 'ಸಹಾಯಕ ಕ್ರಿಯಾಪದ': 'verb',
    ಉಪಸರ್ಗ: 'preposition', ಸಂಯೋಜಕಾವ್ಯಯ: 'conjunction', 'ಭಾವಸೂಚಕ ಅವ್ಯಯ': 'interjection',
    ಸಂಕ್ಷಿಪ್ತ: 'abbreviation', ಸಂಕೇತ: 'symbol', 'ಸಮಾಸ ಪೂರ್ವಪದ': 'prefix', ಪೂರ್ವಪ್ರತ್ಯಯ: 'prefix', ಉತ್ತರಪ್ರತ್ಯಯ: 'suffix', 'ಸಮಾಸ ಉತ್ತರ ಪದ': 'suffix',
};
const FORMS = /^\((?:ಅನಿರ್ದಿಷ್ಟ|ವರ್ತಮಾನ|ಭೂತ|ಬಹುವಚನ|ಪ್ರಥಮ ಪುರುಷ)/; // how the word is inflected
const PHRASES = ['ಪದಗುಚ್ಛ', 'ನುಡಿಗಟ್ಟು'];

/** [[headword, text]]: a line of headwords, a line of text, an empty line. */
const readBabylon = (file) => fs.readFileSync(file, 'utf8').replace(/\r/g, '').split(/\n\s*\n/)
    .map((block) => block.split('\n').filter((line) => line.trim() && !line.startsWith('#')))
    .filter((lines) => lines.length >= 2)
    .map((lines) => [lines[0].split('|')[0].trim(), lines.slice(1).join('<br>')]);

const tidy = (text) => text
    .normalize('NFC')
    .replace(/\$([^$]*)\$/g, (_, formula) => formula.replace(/\\[a-z]+\s*|[{}_^\s]/g, '')) // ${\rm H}_2{\rm O}$ → H2O
    .replace(/\\(.)/g, '$1')
    .replace(/\*+/g, '')
    .replace(/[\u200c\u200d]+(?![\u0c80-\u0cff])/g, '') // only needed inside a word
    .replace(/\s+/g, ' ')
    .replace(/:\s+(?=[(‘“'"]?[A-Za-z])[\s\S]*$/, '') // examples in English, with their translation
    .replace(/[\s:;,.]+$/, '')
    .trim();

const numbered = (text) => text.split(/(?:^|\n)\s*(?:\d+\.\s+)+/).map(tidy).filter((one) => /\p{Script=Kannada}/u.test(one)); // not "Bachelor of Education"

/** The sections of one entry of the Mysore dictionary: [[word, kind, meanings]] */
function readMysore(headword, text) {
    const paragraphs = text
        .replace(/!\[[\s\S]*?\]\([^)]*\)/g, '') // pictures of the pronunciation
        .replace(/See also<br>\[[\s\S]*?\]\([^)]*\)/g, '')
        .replace(/<br>/g, '\n')
        .replace(/&nbsp;/g, ' ')
        .split(/\n\s*\n/)
        .map((one) => one.trim())
        .filter(Boolean);
    const sections = [];
    let section = null;
    let word = headword;
    for (const paragraph of paragraphs) {
        if (KINDS[paragraph]) {
            section = [word, KINDS[paragraph], []];
            sections.push(section);
        } else if (PHRASES.includes(paragraph)) {
            section = null; // phrases made with the word
        } else if (/^[¹²³⁴⁵⁶⁷⁸⁹]/.test(paragraph)) {
            // The next word spelled the same: "²ran", in the entry RAN
            section = null;
            const next = paragraph.match(/^.([\p{Script=Latin}\p{M}' .-]+)/u)?.[1].trim() || '';
            word = keyOf(next) === keyOf(headword) ? next : headword;
        } else if (section && !/^\([^()]*\)\.?$/.test(paragraph) && !FORMS.test(paragraph)) {
            section[2].push(...numbered(paragraph));
        }
    }
    return sections.filter(([, , meanings]) => meanings.length);
}

/** al(l)odial → alodial, allodial; ಅಖಿಲ(ಳ) → ಅಖಿಲ, ಅಖಿಳ */
function spellings(headword) {
    const without = headword.replace(/\([^)]*\)/g, '');
    const all = [without];
    if (/[\u0c80-\u0cff]/.test(headword)) {
        for (const [, options] of headword.matchAll(/\(([^)]*)\)/g)) {
            options.split(/\s+/).forEach((one) => all.push(headword.replace(/[\u0c95-\u0cb9][\u0cbc-\u0ccc]*(?=\()/, '').replace(/\([^)]*\)/, one).replace(/\([^)]*\)/g, '')));
        }
    } else {
        all.push(headword.replace(/[()]/g, ''));
    }
    return all.flatMap((one) => one.split(',')).map((one) => one.trim()).filter(Boolean);
}

function write(name, entries) {
    const shards = new Map();
    for (const [headword, kind, meanings] of entries) {
        for (const word of new Set(spellings(headword))) {
            const key = keyOf(word);
            if (!key) continue;
            const file = shardOf(name, key);
            if (!shards.has(file)) shards.set(file, {});
            const shard = shards.get(file);
            (Object.hasOwn(shard, key) ? shard[key] : (shard[key] = [])).push([word, kind, meanings.slice(0, MOST_MEANINGS)]);
        }
    }
    for (const [file, shard] of shards) fs.writeFileSync(path.join(FOLDER, file), JSON.stringify(shard));
    console.log(`${name}: ${entries.length} entries in ${shards.size} files`);
}

if (require.main === module) {
    const [mysore, parishat] = process.argv.slice(2);
    if (!mysore || !parishat) throw new Error('Give the two files');
    fs.mkdirSync(FOLDER, { recursive: true });
    write('mysore', readBabylon(mysore).flatMap(([word, text]) => readMysore(word, text)));
    write('parishat', readBabylon(parishat)
        .map(([word, text]) => [word, '', numbered(text.replace(/<br>/g, '\n'))])
        .filter(([, , meanings]) => meanings.length));
}

module.exports = { readMysore, spellings, numbered };
