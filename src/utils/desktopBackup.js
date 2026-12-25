import { createBackup } from './backupClient';
import { backupStatus, hasDesktop, writeBackup } from './desktop';

const RETRY_AFTER_MS = 60 * 60 * 1000;
const PART_LENGTH = 4 * 1024 * 1024;

let busy = false;
let failed = null; // { folder, at }

/** The text in parts, never cutting a character that takes two units in half. */
export function splitText(text, length = PART_LENGTH) {
    const parts = [];
    for (let start = 0; start < text.length;) {
        let end = Math.min(start + length, text.length);
        if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end += 1;
        parts.push(text.slice(start, end));
        start = end;
    }
    return parts;
}

/** Makes the desktop app's weekly backup if it is due (desktop/src/backups.rs). Does nothing in a browser. */
export async function syncBackup() {
    if (busy || !hasDesktop('write_backup')) return;
    busy = true;
    let folder;
    try {
        const status = await backupStatus();
        folder = status.folder;
        if (!status.due || (failed?.folder === folder && Date.now() - failed.at < RETRY_AFTER_MS)) return;
        const parts = splitText(JSON.stringify(await createBackup()));
        for (let i = 0; i < parts.length; i++) {
            await writeBackup(parts[i], i === 0, i === parts.length - 1);
        }
        failed = null;
    } catch (err) {
        // Signed out costs one small request, so that is tried again soon
        if (err?.status !== 401) failed = { folder, at: Date.now() };
        throw err;
    } finally {
        busy = false;
    }
}
