/**
 * The single Vercel function. vercel.json rewrites /api/* and /.well-known/* here with the
 * original path in ?path=. Routes are listed in lib/router.js.
 */
const { dispatch, setSecurityHeaders } = require('../lib/router');

module.exports = async (req, res) => {
    setSecurityHeaders(res);

    const url = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
    const query = Object.fromEntries(url.searchParams);
    let pathname = url.pathname;
    if (query.path) {
        const clean = String(query.path).replace(/^\/+/, '');
        pathname = clean.startsWith('.well-known') || clean.startsWith('api/') ? `/${clean}` : `/api/${clean}`;
    }
    delete query.path;

    return dispatch(req, res, pathname, query);
};
