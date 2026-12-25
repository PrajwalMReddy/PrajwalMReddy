/**
 * What a word means, in English.
 *   GET /api/dictionary?word= → { word, entries: [{ word, language, kind, meanings, source }] }
 * source is 'wiktionary' or 'alar'. An entry's word is the listed form, such as "run" for "ran".
 * Nothing is stored.
 */
const { requireAuth } = require('../auth');
const { lookUp } = require('../../services/dictionary');

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    try {
        const found = await lookUp(req.query.word);
        if (!found.word) return res.status(400).json({ error: 'A word is required' });
        return res.status(200).json(found);
    } catch (error) {
        console.error('Dictionary lookup failed:', error.message);
        return res.status(502).json({ error: 'The dictionary could not be reached' });
    }
};
