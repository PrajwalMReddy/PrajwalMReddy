/**
 * The desktop app (desktop/). It shows this site, so its extra functions are used from here.
 *
 * An installed app can be older than the site: ask hasDesktop('<function>') before offering one.
 * Only the admin address may call the app (desktop/tauri.conf.json); everywhere else these are off.
 */
const invoke = (command, args) => window.__TAURI_INTERNALS__.invoke(command, args);

export const hasDesktop = (name) => Boolean(window.__DESKTOP__?.functions?.includes(name));

/** What the app should notify about: [{ key, at (ms), title, body, path }]; replaces the last list. */
export const setSchedule = (items, language) => invoke('set_schedule', { items, language });

export const hideCapture = () => invoke('hide_capture');

/** Opens an address of this host in a normal app window. */
export const openPage = (path) => invoke('open_page', { path });
