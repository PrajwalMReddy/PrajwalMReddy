/**
 * Theme and language, shared by www.prajwalmreddy.com and admin.prajwalmreddy.com. Browser
 * storage belongs to one host, so a cookie on the parent domain carries these two between them.
 * The script in public/index.html copies the cookie into localStorage before anything reads it.
 * On other hosts (localhost, previews) there is no cookie and localStorage is all there is.
 */
const DOMAIN = 'prajwalmreddy.com';
const MAX_AGE = 400 * 24 * 60 * 60; // the longest browsers allow

const isSharedHost = () => typeof window !== 'undefined'
    && (window.location.hostname === DOMAIN || window.location.hostname.endsWith(`.${DOMAIN}`));

export const readSharedSetting = (key) => {
    if (!isSharedHost()) return null;
    const entry = document.cookie.split('; ').find((c) => c.startsWith(`${key}=`));
    return entry ? decodeURIComponent(entry.slice(key.length + 1)) : null;
};

export const writeSharedSetting = (key, value) => {
    if (!isSharedHost()) return;
    document.cookie = `${key}=${encodeURIComponent(value)}; Domain=${DOMAIN}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax; Secure`;
};
