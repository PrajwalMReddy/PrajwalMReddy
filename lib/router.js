/**
 * The one list of API routes, used by the Vercel entry point (api/index.js), the local dev
 * server (scripts/dev-api.js) and the MCP tools (lib/internalApi.js).
 *
 * Each handler is loaded with a literal require() so Vercel's bundler can see every file.
 * Path parameters (:id) arrive in req.query. A trailing "/*" matches the path and anything
 * below it; such handlers read req.routePath to tell their sub-routes apart.
 */

const ROUTES = [
    // Sign-in
    ['/api/auth/login', () => require('./api-handlers/auth/login')],
    ['/api/auth/logout', () => require('./api-handlers/auth/logout')],
    ['/api/auth/session', () => require('./api-handlers/auth/session')],

    // Tasks, notes, reminders
    ['/api/todos', () => require('./api-handlers/todos')],
    ['/api/todos/:id', () => require('./api-handlers/todos/[id]')],
    ['/api/notes', () => require('./api-handlers/notes')],
    // Voice memo recordings; listed before /api/notes/:id so "media" is not taken for a note id
    ['/api/notes/media', () => require('./api-handlers/notes/media')],
    ['/api/notes/media/:id', () => require('./api-handlers/notes/media')],
    ['/api/notes/:id',() => require('./api-handlers/notes/[id]')],
    ['/api/reminders', () => require('./api-handlers/reminders')],
    ['/api/reminders/:id', () => require('./api-handlers/reminders')],
    ['/api/notifications/read', () => require('./api-handlers/notifications')],

    // The Library: saved links and uploaded files
    ['/api/library', () => require('./api-handlers/library')],
    ['/api/library/:id', () => require('./api-handlers/library')],
    ['/api/library/:id/complete', () => require('./api-handlers/library')],
    ['/api/library/:id/chunks/:n', () => require('./api-handlers/library')],
    ['/api/library/:id/words/:page', () => require('./api-handlers/library')],
    ['/api/listening', () => require('./api-handlers/listening')],
    ['/api/library/:id/listening', () => require('./api-handlers/listening')],
    ['/api/library/:id/audio/:page', () => require('./api-handlers/listening')],

    // Word meanings, for the bar over selected text in PDFs
    ['/api/dictionary', () => require('./api-handlers/dictionary')],

    // Screen time recorded by the desktop app
    ['/api/screen-time/*', () => require('./api-handlers/screen-time')],

    // Networking
    ['/api/networking/people', () => require('./api-handlers/networking/people')],
    ['/api/networking/people/:id', () => require('./api-handlers/networking/people/[id]')],
    ['/api/networking/interactions', () => require('./api-handlers/networking/interactions')],
    ['/api/networking/interactions/:id', () => require('./api-handlers/networking/interactions/[id]')],

    // Budget
    ['/api/budget/expenses', () => require('./api-handlers/budget/expenses')],
    ['/api/budget/expenses/:id', () => require('./api-handlers/budget/expenses/[id]')],
    ['/api/budget/income', () => require('./api-handlers/budget/income')],
    ['/api/budget/income/:id', () => require('./api-handlers/budget/income/[id]')],
    ['/api/budget/planner', () => require('./api-handlers/budget/planner')],
    ['/api/budget/planner/:id', () => require('./api-handlers/budget/planner/[id]')],
    ['/api/budget/stats', () => require('./api-handlers/budget/stats')],

    // Website content
    ['/api/cms/content', () => require('./api-handlers/cms/content')],
    ['/api/cms/markdown', () => require('./api-handlers/cms/markdown')],
    ['/api/cms/upload', () => require('./api-handlers/cms/upload')],
    ['/api/cms/images/:id', () => require('./api-handlers/cms/upload')],
    ['/api/konami/levels', () => require('./api-handlers/konami/levels')],

    // Sitemap for search engines, served at /sitemap.xml (vercel.json rewrite), and the same
    // page list as JSON. Both add the admin pages for a signed-in admin.
    ['/api/sitemap.xml', () => require('./api-handlers/sitemap')],
    ['/api/site/pages', () => require('./api-handlers/sitemap')],
    // The blog's RSS feed, at /rss.xml (vercel.json rewrite).
    ['/api/rss.xml', () => require('./api-handlers/rss')],

    // Dashboard feeds and settings: news, weather, calendar, settings
    ['/api/dashboard/*', () => require('./api-handlers/dashboard')],

    // Database storage, backup and restore
    ['/api/data/*', () => require('./api-handlers/data')],

    // MCP sign-in (OAuth). These URLs are registered with connected apps: do not change them.
    ['/.well-known/oauth-authorization-server/*', () => require('./api-handlers/oauth')],
    ['/.well-known/oauth-protected-resource/*', () => require('./api-handlers/oauth')],
    ['/api/mcp/authorize', () => require('./api-handlers/oauth')],
    ['/api/mcp/token', () => require('./api-handlers/oauth')],
    ['/api/mcp/register', () => require('./api-handlers/oauth')],
    ['/api/mcp/tokens/*', () => require('./api-handlers/oauth')],
    ['/api/mcp/oauth/*', () => require('./api-handlers/oauth')],

    // MCP server
    ['/.well-known/mcp', () => require('./api-handlers/mcp')],
    ['/.well-known/mcp.json', () => require('./api-handlers/mcp')],
    ['/api/mcp/*', () => require('./api-handlers/mcp')],
];

function compile([pattern, load]) {
    const wildcard = pattern.endsWith('/*');
    const base = wildcard ? pattern.slice(0, -2) : pattern;
    const names = [];
    const source = base
        .split('/')
        .map((part) => {
            if (part.startsWith(':')) {
                names.push(part.slice(1));
                return '([^/]+)';
            }
            return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('/');
    const regex = new RegExp(`^${source}${wildcard ? '(?:/.*)?' : ''}$`);
    return { pattern, regex, names, load };
}

const COMPILED = ROUTES.map(compile);

/**
 * Finds the handler for a path. Returns { handler, params, pattern } or null.
 */
function resolveRoute(pathname) {
    const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    for (const route of COMPILED) {
        const match = clean.match(route.regex);
        if (!match) continue;
        const params = {};
        route.names.forEach((name, i) => {
            params[name] = decodeURIComponent(match[i + 1]);
        });
        return { handler: route.load(), params, pattern: route.pattern, path: clean };
    }
    return null;
}

/**
 * Runs the handler for req, given the path and query already taken from the URL.
 * Sets req.query (query string plus path parameters) and req.routePath.
 */
async function dispatch(req, res, pathname, query = {}) {
    const route = resolveRoute(pathname);
    if (!route) {
        return res.status(404).json({ error: 'Not found', path: pathname });
    }
    req.query = { ...query, ...route.params };
    req.routePath = route.path;
    return route.handler(req, res);
}

function setSecurityHeaders(res) {
    if (!res || !res.setHeader || res.headersSent) return;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
}

module.exports = { ROUTES, resolveRoute, dispatch, setSecurityHeaders };
