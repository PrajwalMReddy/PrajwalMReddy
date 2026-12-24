/**
 * The admin pages have their own address, admin.prajwalmreddy.com; everything else is on www.
 * Both are the same deployment, so on any other host (localhost, previews) links stay relative.
 * vercel.json redirects /admin from www, but links inside the app never reach the server.
 */
const PUBLIC_HOST = 'www.prajwalmreddy.com';
const ADMIN_HOST = 'admin.prajwalmreddy.com';

/** The full address of a path that belongs on the other host, or null when it opens right here. */
export const otherHostUrl = (path, hostname = window.location.hostname) => {
    const isAdminPath = /^\/admin(?:[/?#]|$)/.test(path);
    if (hostname === PUBLIC_HOST && isAdminPath) return `https://${ADMIN_HOST}${path}`;
    if (hostname === ADMIN_HOST && !isAdminPath) return `https://${PUBLIC_HOST}${path}`;
    return null;
};
