/**
 * Two dictionaries that explain words in Kannada: the University of Mysore's for English words, and the Kannada
 * Sahitya Parishat's concise one for Kannada words. scripts/build-dictionaries.js makes their files, which are
 * private: they are not in git, and nothing but the signed-in lookup may give them out.
 */
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const FOLDER = path.join(__dirname, '..', 'dictionaries');

const keyOf = (word) => word.normalize('NFC').replace(/[\u00ad\u200b-\u200d\ufeff]/g, '').replace(/[’ʼ]/g, "'").toLowerCase().trim();
/** The file that has a word: each has a 256th of the dictionary, so that a lookup reads little. */
const shardOf = (name, key) => `${name}-${crypto.createHash('md5').update(key).digest('hex').slice(0, 2)}.json`;

let warned = false;

/** Its entries, as services/dictionary.js gives them; none when the files aren't there. */
async function findKannadaMeanings(word) {
    const isKannada = /\p{Script=Kannada}/u.test(word);
    const source = isKannada ? 'parishat' : 'mysore';
    const key = keyOf(word);
    let shard;
    try {
        shard = JSON.parse(await fs.readFile(path.join(FOLDER, shardOf(source, key)), 'utf8'));
    } catch (error) {
        if (!warned) console.error('The Kannada dictionaries could not be read:', error.message);
        warned = true;
        return [];
    }
    if (!Object.hasOwn(shard, key)) return [];
    const entries = shard[key].map(([listed, kind, meanings]) => ({ word: listed, language: isKannada ? 'Kannada' : 'English', kind, meanings, source }));
    // "ran" is also listed as RAN, the Royal Australian Navy
    return [...entries.filter((entry) => entry.word === word), ...entries.filter((entry) => entry.word !== word)];
}

module.exports = { FOLDER, findKannadaMeanings, keyOf, shardOf };
