const { connectToDatabase } = require('../db');

// The blog's RSS feed, for feed readers, at /rss.xml (vercel.json rewrites it here): the newest
// public posts first, those without a date last. Posts that aren't public are left out.
const SITE = 'https://www.prajwalmreddy.com';
const LIMIT = 50;

const escapeXml = (s) => String(s ?? '').replace(/[<>&'"]/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
}[c]));

const timeOf = (value) => {
    const d = value ? new Date(value) : null;
    return d && !Number.isNaN(d.getTime()) ? d.getTime() : null;
};

const isPublic = (item) => item && (!item.visibility || item.visibility === 'public');

// A post that lives elsewhere (Substack) links there; the rest link to their page here.
const isExternal = (post) => Boolean(post.externalUrl) && !post.component
    && (post.type === 'external' || post.source === 'external' || post.source === 'substack' || !post.slug);

async function readData(collection) {
    const db = await connectToDatabase();
    const doc = await db.collection(collection).findOne({ _id: 'current' });
    return doc ? doc.data : null;
}

const newestFirst = (items) => items
    .map((item, index) => ({ item, index, time: timeOf(item.date) }))
    .sort((a, b) => (b.time ?? -Infinity) - (a.time ?? -Infinity) || a.index - b.index)
    .map(({ item }) => item)
    .slice(0, LIMIT);

async function blogFeed() {
    const data = await readData('cms_blog');
    const posts = (Array.isArray(data) ? data : []).filter((post) => isPublic(post) && post.title && (post.slug || post.externalUrl));
    return {
        title: 'Prajwal Reddy: Blog',
        link: `${SITE}/blog`,
        self: `${SITE}/rss.xml`,
        description: 'Posts from Prajwal Reddy\'s blog.',
        language: 'en',
        items: newestFirst(posts).map((post) => {
            const link = isExternal(post) ? post.externalUrl : `${SITE}/blog/${encodeURIComponent(post.slug)}`;
            return {
                title: post.title,
                link,
                guid: post.slug ? `${SITE}/blog/${encodeURIComponent(post.slug)}` : link,
                description: post.description || '',
                date: post.date,
            };
        }),
    };
}

function buildRss(feed) {
    const items = feed.items.map((item) => {
        const time = timeOf(item.date);
        return [
            '    <item>',
            `      <title>${escapeXml(item.title)}</title>`,
            `      <link>${escapeXml(item.link)}</link>`,
            `      <guid isPermaLink="true">${escapeXml(item.guid)}</guid>`,
            item.description ? `      <description>${escapeXml(item.description)}</description>` : null,
            time !== null ? `      <pubDate>${new Date(time).toUTCString()}</pubDate>` : null,
            '    </item>',
        ].filter(Boolean).join('\n');
    });
    const newest = feed.items.map((item) => timeOf(item.date)).filter((t) => t !== null).sort((a, b) => b - a)[0];
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        '  <channel>',
        `    <title>${escapeXml(feed.title)}</title>`,
        `    <link>${escapeXml(feed.link)}</link>`,
        `    <atom:link href="${escapeXml(feed.self)}" rel="self" type="application/rss+xml" />`,
        `    <description>${escapeXml(feed.description)}</description>`,
        `    <language>${feed.language}</language>`,
        newest ? `    <lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>` : null,
        ...items,
        '  </channel>',
        '</rss>',
        '',
    ].filter((line) => line !== null).join('\n');
}

module.exports = async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD');
        return res.status(405).json({ error: 'Method not allowed' });
    }
    try {
        const feed = await blogFeed();
        res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
        // Feed readers poll often; a few minutes' copy at the edge spares the database.
        res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
        return res.status(200).send(req.method === 'HEAD' ? '' : buildRss(feed));
    } catch (err) {
        console.error('[rss] Could not build the feed:', err.message);
        return res.status(503).json({ error: 'Feed unavailable' });
    }
};

module.exports.buildRss = buildRss;
module.exports.blogFeed = blogFeed;
