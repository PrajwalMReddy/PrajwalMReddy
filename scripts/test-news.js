// Following: a publication read from its own feed always shows its latest three articles.
const { parseRssFeed, paginateArticles, followingChannel } = require('../services/news');

const DAY = 86400000;
let passed = 0;
let failed = 0;
const check = (name, actual, expected) => {
    if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
    else { failed += 1; console.error(`FAIL ${name}: ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`); }
};
const feed = (ages) => ages.map((age) => `<item><title>A${age}</title><link>https://example.com/${age}</link>`
    + `<dc:date>${new Date(Date.now() - age * DAY - 1000).toISOString()}</dc:date></item>`).join('');
const shown = (entry, ages, days = 7) => {
    const articles = parseRssFeed(feed(ages), followingChannel(entry, days), 25, days * DAY);
    return paginateArticles([articles], { maxAgeMs: days * DAY }).articles.map((a) => a.title);
};
const publication = { type: 'publication', name: 'P', feedUrl: 'https://example.com/rss' };

check('all old: latest 3', shown(publication, [20, 35, 43, 52]), ['A20', 'A35', 'A43']);
check('feed out of order', shown(publication, [52, 20, 43, 35]), ['A20', 'A35', 'A43']);
check('one recent: filled up to 3', shown(publication, [1, 35, 43, 52]), ['A1', 'A35', 'A43']);
check('busy: every recent one, nothing old', shown(publication, [0, 1, 2, 3, 20]), ['A0', 'A1', 'A2', 'A3']);
check('fewer than 3 in the feed', shown(publication, [90]), ['A90']);
check('authors keep the window', shown({ ...publication, type: 'author' }, [1, 20]), ['A1']);
check('no feed address: search, no minimum', followingChannel({ type: 'publication', domain: 'example.com' }, 7).keepLatest, undefined);

console.log(`news: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
