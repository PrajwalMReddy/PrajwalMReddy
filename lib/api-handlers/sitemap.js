const { connectToDatabase } = require('../db');
const { isAuthenticated } = require('../auth');

// /sitemap.xml (vercel.json rewrites it here), and the same list as JSON at /api/site/pages
// (used by the list_site_pages MCP tool). Lists the public pages of the site plus every
// public blog post and research article. The Konami pages and external blog and research links
// are left out. Admin pages are listed only when a signed-in admin asks for it, so search engines
// never see them. If the database cannot be reached, the fixed pages are still listed.
const SITE = 'https://www.prajwalmreddy.com';
// The admin pages have their own host, without /admin in the address (src/utils/siteUrls.js).
const ADMIN_SITE = 'https://admin.prajwalmreddy.com';
const pageUrl = (page) => (page.admin ? ADMIN_SITE : SITE) + page.path;

const STATIC_PAGES = [
    { path: '/' },
    { path: '/about' },
    { path: '/projects' },
    { path: '/experience' },
    { path: '/blog' },
    { path: '/research' },
    { path: '/research/bengaluru-telugu-dictionary' },
    { path: '/photography' },
    // Keep in step with PAGES in src/components/KannadaDisco.js.
    { path: '/kannadadisco' },
    ...['about-us', 'testimonial', 'photo-gallery', 'media-coverage', 'commendations-partnerships',
        'contact-us', 'privacy-policy', 'terms-conditions'].map((slug) => ({ path: `/kannadadisco/${slug}` })),
    { path: '/updates' },
    // The archive (/collections/archive) is left out on purpose: it is reached only from this page.
    { path: '/collections/now' },
];

// Keep in step with the admin routes in src/App.js and the tabs in CmsAdmin.js and BudgetAdmin.js.
const ADMIN_PAGES = [
    '/',
    '/cms',
    ...['home', 'projects', 'experiences', 'research', 'blog', 'photography', 'updates', 'collections', 'about']
        .map((tab) => `/cms/${tab}`),
    '/budget',
    ...['expenses', 'income', 'planner', 'statistics'].map((tab) => `/budget/${tab}`),
    '/todo',
    '/notes',
    '/networking',
    '/library',
    '/screen-time',
    '/konami',
    '/changelog',
].map((path) => ({ path, admin: true }));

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

async function collectPages({ includeAdmin = false } = {}) {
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
            // Substack and other external posts have no page of their own here.
            if (!post.component && (post.externalUrl || post.type === 'external'
                || post.source === 'external' || post.source === 'substack')) continue;
            add({
                path: `/blog/${encodeURIComponent(post.slug)}`,
                lastmod: toDate(post.updatedAt || post.date),
            });
        }
        for (const item of research) {
            if (item.type === 'external') continue;
            add({
                path: `/research/${encodeURIComponent(item.slug)}`,
                lastmod: toDate(item.updatedAt || item.date),
            });
        }
    } catch (err) {
        console.warn('[sitemap] Could not read posts:', err.message);
    }
    if (includeAdmin) pages.push(...ADMIN_PAGES);
    return pages;
}

function buildXml(pages) {
    const urls = pages.map((p) => [
        '  <url>',
        `    <loc>${escapeXml(pageUrl(p))}</loc>`,
        p.lastmod ? `    <lastmod>${p.lastmod}</lastmod>` : null,
        '  </url>',
    ].filter(Boolean).join('\n'));
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

module.exports = async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD');
        return res.status(405).json({ error: 'Method not allowed' });
    }
    const isAdmin = isAuthenticated(req);
    const pages = await collectPages({ includeAdmin: isAdmin });
    res.setHeader('Vary', 'Cookie');
    if (isAdmin) {
        res.setHeader('Cache-Control', 'private, no-store');
    } else {
        // No shared (CDN) caching: a cached public copy would otherwise be served to admins too.
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        res.removeHeader && res.removeHeader('Pragma');
        res.removeHeader && res.removeHeader('Expires');
    }
    if (req.routePath === '/api/site/pages') {
        return res.status(200).json({
            pages: pages.map((p) => ({
                path: p.path,
                url: pageUrl(p),
                admin: Boolean(p.admin),
                ...(p.lastmod ? { lastmod: p.lastmod } : {}),
            })),
        });
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(req.method === 'HEAD' ? '' : buildXml(pages));
};

module.exports.collectPages = collectPages;
module.exports.buildXml = buildXml;
