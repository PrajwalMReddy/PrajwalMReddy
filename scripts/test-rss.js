// The blog's RSS feed: valid-looking RSS, newest posts first, private posts left out, text escaped.
const Module = require('module');
const path = require('path');

const posts = [
    { slug: 'old', title: 'Old post', description: 'First', date: '2024-01-05', visibility: 'public' },
    { slug: 'new', title: 'Fish & <chips>', description: 'Says "hi"', date: '2026-03-01' },
    { slug: 'secret', title: 'Private', date: '2026-06-01', visibility: 'private' },
    { slug: 'on-substack', title: 'On Substack', externalUrl: 'https://example.substack.com/p/x', source: 'substack', date: '2025-07-01' },
    { slug: 'undated', title: 'No date' },
];
// A database stand-in, so the feed is built without a connection.
const fakeDb = { collection: () => ({ findOne: async () => ({ _id: 'current', data: posts }) }) };
const dbPath = path.join(__dirname, '..', 'lib', 'db.js');
require.cache[require.resolve(dbPath)] = { id: dbPath, filename: dbPath, loaded: true, exports: { connectToDatabase: async () => fakeDb } };

const rss = require('../lib/api-handlers/rss');

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
    if (ok) passed += 1;
    else {
        failed += 1;
        console.log(`  FAIL ${name}${detail ? `\n       ${detail}` : ''}`);
    }
};

(async () => {
    const xml = rss.buildRss(await rss.blogFeed());
    const titles = [...xml.matchAll(/<item>\s*<title>([^<]*)<\/title>/g)].map((m) => m[1]);
    check('starts as RSS 2.0', xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"'));
    check('has its own address', xml.includes('<atom:link href="https://www.prajwalmreddy.com/rss.xml" rel="self"'));
    check('newest first, undated last', JSON.stringify(titles) === JSON.stringify(['Fish &amp; &lt;chips&gt;', 'On Substack', 'Old post', 'No date']), JSON.stringify(titles));
    check('private posts are left out', !xml.includes('Private'));
    check('text is escaped', xml.includes('<description>Says &quot;hi&quot;</description>'));
    check('a post here links to its page', xml.includes('<link>https://www.prajwalmreddy.com/blog/new</link>'));
    check('a Substack post links there', xml.includes('<link>https://example.substack.com/p/x</link>'));
    check('a Substack post is known by its Substack address', xml.includes('<guid isPermaLink="true">https://example.substack.com/p/x</guid>') && !xml.includes('/blog/undefined'));
    check('no language is claimed, as posts are in English and Kannada', !xml.includes('<language>'));
    check('dates are RFC 822', xml.includes('<pubDate>Sun, 01 Mar 2026 00:00:00 GMT</pubDate>'));
    check('the build date is the newest post', xml.includes('<lastBuildDate>Sun, 01 Mar 2026 00:00:00 GMT</lastBuildDate>'));

    // The handler itself: content type, and GET only.
    const response = () => {
        const res = { headers: {}, statusCode: 0, body: '' };
        res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
        res.status = (code) => { res.statusCode = code; return res; };
        res.send = (body) => { res.body = body; return res; };
        res.json = (body) => { res.body = JSON.stringify(body); return res; };
        return res;
    };
    const got = response();
    await rss({ method: 'GET', routePath: '/api/rss.xml', query: {} }, got);
    check('served as RSS', got.statusCode === 200 && got.headers['content-type'] === 'application/rss+xml; charset=utf-8');
    const posted = response();
    await rss({ method: 'POST', routePath: '/api/rss.xml', query: {} }, posted);
    check('only GET and HEAD', posted.statusCode === 405);

    console.log(`rss: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
})();
