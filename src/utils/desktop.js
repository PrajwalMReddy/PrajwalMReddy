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

/** Makes the quick capture window as tall as its page needs; both in the page's pixels. */
export const fitCapture = (width, height) => invoke('fit_capture', { width, height });

/** Opens an address of this host in a normal app window. */
export const openPage = (path) => invoke('open_page', { path });

/** What was recorded and not saved yet: { device, deviceName, days: [{ day, revision, entries }] } */
export const takeUsage = () => invoke('take_usage');

export const markUsageSaved = (day, revision) => invoke('usage_saved', { day, revision });

/** { limits: [{ key, seconds, title, body }] } */
export const setUsageRules = (rules) => invoke('set_usage_rules', { rules });

/** A notification; clicking it opens `path`, an address of this host. */
export const showNotice = (title, body, path) => invoke('show_notice', { title, body, path });

/** Automatic backups on this computer: { folder, found, last ('YYYY-MM-DD'), due } */
export const backupStatus = () => invoke('backup_status');

/** Asks for the folder; also turns automatic backups on. */
export const chooseBackupFolder = () => invoke('choose_backup_folder');

export const stopBackups = () => invoke('stop_backups');

export const writeBackup = (text, first, last) => invoke('write_backup', { text, first, last });
