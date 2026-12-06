const { connectToDatabase } = require('../db');

// /sitemap.xml (vercel.json rewrites it here). Lists the public pages of the site plus every
// public blog post and research article. Admin pages, the Konami pages and external research
// links are left out. If the database cannot be reached, the fixed pages are still listed.
const SITE = 'https://www.prajwalmreddy.com';

const STATIC_PAGES = [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/about', priority: '0.8', changefreq: 'monthly' },
    { path: '/projects', priority: '0.8', changefreq: 'monthly' },
    { path: '/experience', priority: '0.8', changefreq: 'monthly' },
    { path: '/blog', priority: '0.8', changefreq: 'weekly' },
    { path: '/research', priority: '0.8', changefreq: 'monthly' },
    { path: '/research/bengaluru-telugu-dictionary', priority: '0.6', changefreq: 'monthly' },
    { path: '/photography', priority: '0.6', changefreq: 'monthly' },
];

const isPublic = (item) => item && item.slug && (!item.visibility || item.visibility === 'public');

function toDate(value) {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

const escapeXml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
}[c]));

async function readList(db, collection) {
    const doc = await db.collection(collection).findOne({ _id: 'current' });
    return doc && Array.isArray(doc.data) ? doc.data.filter(isPublic) : [];
}

async function collectPages() {
    const pages = STATIC_PAGES.map((p) => ({ ...p }));
    const seen = new Set(pages.map((p) => p.path));
    const add = (page) => {
        if (seen.has(page.path)) return;
        seen.add(page.path);
        pages.push(page);
    };

    try {
        const db = await connectToDatabase();
        const [blog, research] = await Promise.all([
            readList(db, 'cms_blog'),
            readList(db, 'cms_research'),
        ]);
        for (const post of blog) {
            add({
                path: `/blog/${encodeURIComponent(post.slug)}`,
                lastmod: toDate(post.updatedAt || post.date),
                priority: '0.7',
                changefreq: 'yearly',
            });
        }
        for (const item of research) {
            if (item.type === 'external') continue;
            add({
                path: `/research/${encodeURIComponent(item.slug)}`,
                lastmod: toDate(item.updatedAt || item.date),
                priority: '0.7',
                changefreq: 'yearly',
            });
        }
    } catch (err) {
        console.warn('[sitemap] Could not read posts:', err.message);
    }
    return pages;
}

function buildXml(pages) {
    const urls = pages.map((p) => [
        '  <url>',
        `    <loc>${escapeXml(SITE + p.path)}</loc>`,
        p.lastmod ? `    <lastmod>${p.lastmod}</lastmod>` : null,
        p.changefreq ? `    <changefreq>${p.changefreq}</changefreq>` : null,
        p.priority ? `    <priority>${p.priority}</priority>` : null,
        '  </url>',
    ].filter(Boolean).join('\n'));
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

module.exports = async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD');
        return res.status(405).json({ error: 'Method not allowed' });
    }
    const xml = buildXml(await collectPages());
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    // Overrides the no-store default from setSecurityHeaders: crawlers may cache it for an hour.
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    res.removeHeader && res.removeHeader('Pragma');
    res.removeHeader && res.removeHeader('Expires');
    return res.status(200).send(req.method === 'HEAD' ? '' : xml);
};

module.exports.collectPages = collectPages;
module.exports.buildXml = buildXml;
