/**
 * What a word means, in English or Kannada.
 *   GET /api/dictionary?word=&in=en|kn → { word, entries: [{ word, language, kind, meanings, source, note? }] }
 * source is 'wiktionary', 'alar' or 'kn-wiktionary'; only the last is in Kannada, and in=kn gives the
 * others when it has nothing. An entry's word is the listed form, such as "run" for "ran".
 * Nothing is stored here; browsers keep an answer for a week.
 */
const { requireAuth } = require('../auth');
const { lookUp } = require('../../services/dictionary');

module.exports = async (req, res) => {
    if (!requireAuth(req, res)) return;
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    try {
        const { standIn, ...found } = await lookUp(req.query.word, req.query.in === 'kn' ? 'kn' : 'en');
        if (!found.word) return res.status(400).json({ error: 'A word is required' });
        if (found.entries.length && !standIn) res.setHeader('Cache-Control', 'private, max-age=604800');
        return res.status(200).json(found);
    } catch (error) {
        console.error('Dictionary lookup failed:', error.message);
        return res.status(502).json({ error: 'The dictionary could not be reached' });
    }
};
