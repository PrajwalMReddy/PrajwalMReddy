/**
 * The admin pages have their own address, admin.prajwalmreddy.com; everything else is on www.
 * Both are the same deployment. Inside the app every admin path starts with /admin (routes,
 * links, shortcuts); on the admin host the address bar leaves that out, so /admin/notes is
 * admin.prajwalmreddy.com/notes. SiteRouter and siteHref translate between the two.
 * The public hosts have no admin pages at all: /admin there is a page that doesn't exist.
 * On localhost, which has one host for everything, addresses are the app's own paths.
 */
const PUBLIC_HOST = 'www.prajwalmreddy.com';
const ADMIN_HOST = 'admin.prajwalmreddy.com';

const isPublicHost = (hostname) => hostname !== ADMIN_HOST
    && /(?:^|\.)(?:prajwalmreddy\.com|vercel\.app)$/.test(hostname);

const currentHost = () => (typeof window === 'undefined' ? '' : window.location.hostname);

const isAdminPath = (path) => /^\/admin(?:[/?#]|$)/.test(path);
// The game opens on whichever host the code was typed on: its code is kept in that browser tab.
const isGamePath = (path) => /^\/konami\/[^/?#]/.test(path);

const withoutAdmin = (path) => {
    const rest = path.slice('/admin'.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
};

export const isAdminHost = (hostname = currentHost()) => hostname === ADMIN_HOST;

export const hasAdminPages = (hostname = currentHost()) => !isPublicHost(hostname);

/** The address to show or link to for an app path: a full URL when it is on the other host. */
export const siteHref = (path, hostname = currentHost()) => {
    if (isGamePath(path)) return path;
    if (hostname === ADMIN_HOST) return isAdminPath(path) ? withoutAdmin(path) : `https://${PUBLIC_HOST}${path}`;
    if (isPublicHost(hostname) && isAdminPath(path)) return `https://${ADMIN_HOST}${withoutAdmin(path)}`;
    return path;
};

/** The app path of an address on the admin host. */
export const adminHostPath = (pathname) => {
    if (isGamePath(pathname) || isAdminPath(pathname)) return pathname;
    return pathname === '/' ? '/admin' : `/admin${pathname}`;
};

export const isOtherHost = (href) => href.startsWith('https://');
