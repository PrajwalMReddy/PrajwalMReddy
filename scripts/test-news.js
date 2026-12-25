// Following: a publication read from its own feed always shows its latest three articles,
// and its feed is found from its website.
const { parseRssFeed, paginateArticles, followingChannel, fetchFollowing, findFeedUrl } = require('../services/news');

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

const rss = '<link rel="alternate" type="application/rss+xml" title="Feed" href="/feeds/rss?a=1&amp;b=2">';
check('feed named by a page', findFeedUrl(`<head>${rss}</head>`, 'https://example.com/news/'), 'https://example.com/feeds/rss?a=1&b=2');
check('not the comments feed', findFeedUrl('<link type="application/rss+xml" href="/comments/feed"><link href=\'https://f.example.com/x\' type=\'application/atom+xml\'>', 'https://example.com'), 'https://f.example.com/x');
check('page without a feed', findFeedUrl('<link rel="stylesheet" href="/a.css">', 'https://example.com'), '');

(async () => {
    const pages = {
        'https://example.com/': `<!doctype html><html><head>${rss}</head></html>`,
        'https://example.com/feeds/rss?a=1&b=2': `<rss>${feed([20, 35, 43, 52])}</rss>`,
        'https://plain.example.com/': '<!doctype html><html><head></head></html>',
    };
    const asked = [];
    const realWarn = console.warn;
    console.warn = () => {};
    global.fetch = async (url) => {
        const address = new URL(url).href;
        asked.push(address);
        if (address.startsWith('https://news.google.com/')) return new Response(`<rss>${feed([2])}</rss>`);
        return address in pages ? new Response(pages[address]) : new Response('', { status: 404 });
    };
    const titles = async (entry) => (await fetchFollowing(entry, 7, 25, 7 * DAY)).map((a) => a.title);

    check('website only: its feed is found', await titles({ type: 'publication', name: 'P', domain: 'http://example.com/', feedUrl: '' }), ['A20', 'A35', 'A43']);
    check('web page given as the feed', await titles({ ...publication, feedUrl: 'https://example.com/' }), ['A20', 'A35', 'A43']);
    check('no feed on the page: searched', await titles({ ...publication, feedUrl: 'https://plain.example.com/' }), ['A2']);
    check('by the website', decodeURIComponent(asked.at(-1)).includes('q=site:plain.example.com when:7d'), true);
    check('website down: searched', await titles({ type: 'publication', name: 'P', domain: 'gone.example.com' }), ['A2']);
    asked.length = 0;
    check('authors are searched by name', await titles({ type: 'author', name: 'N', domain: 'example.com' }), ['A2']);
    check('without reading the website', asked.length, 1);

    console.warn = realWarn;
    console.log(`news: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
})();
