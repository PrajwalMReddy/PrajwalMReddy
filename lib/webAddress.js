// Used by the server and the admin pages, so both agree on whether a page is already saved.
const MAX_URL = 2000;
const TRACKING = /^(utm_\w+|fbclid|gclid|dclid|msclkid|igshid|mc_cid|mc_eid)$/i;

/** The address to save, without tracking parameters; null if it isn't a web address. */
function cleanUrl(value) {
    const text = String(value || '').trim();
    if (!text || text.length > MAX_URL) return null;
    try {
        const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) && !/^[\w.-]+:\d/.test(text) ? text : `https://${text}`);
        if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.') || url.username || url.password) return null;
        const tracking = [...url.searchParams.keys()].filter((key) => TRACKING.test(key));
        tracking.forEach((key) => url.searchParams.delete(key));
        return url.href;
    } catch {
        return null;
    }
}

module.exports = { cleanUrl };
