/**
 * The admin's one way to ask, warn and report. AdminDialogHost (mounted by AdminLayout) draws
 * everything here in the admin's own style and language, so every page looks and behaves the same.
 *
 *   Ask before a change:   if (!(await confirmAction(t('…deleteConfirm…'), { itemName: task.title }))) return;
 *   Report a change:       notify(t('…deleted…'));                      // green tick, fades by itself
 *   Report a problem:      notify(err.message, { type: 'error' });       // red, stays a little longer
 *   Validation problem:    showAlert(t('…titleRequired…'));             // same as an error toast
 *
 * Questions are short ("Delete this task?"). The dialog adds the second line itself: the item's
 * name when itemName is given, and "This can't be undone." for every destructive question.
 * If no host is mounted (a page outside AdminLayout) these fall back to the browser.
 */

let host = null; // set by AdminDialogHost: (request) => void

export const registerDialogHost = (fn) => {
    host = fn;
    return () => {
        if (host === fn) host = null;
    };
};

/**
 * Ask before doing something. Resolves true when confirmed.
 * options: { confirmLabel, cancelLabel, danger = true, detail, itemName }
 *  - confirmLabel: button text; defaults to "Delete" for danger, "OK" otherwise
 *  - itemName: the thing being changed, shown in quotes under the question
 *  - detail: an extra explanation under the question (replaces the default line)
 */
export const confirmAction = (message, options = {}) => {
    if (!host) {
        const full = [message, options.itemName ? `"${options.itemName}"` : '', options.detail || '']
            .filter(Boolean)
            .join('\n');
        return Promise.resolve(window.confirm(full));
    }
    return new Promise((resolve) => {
        host({ kind: 'confirm', message, danger: options.danger !== false, ...options, resolve });
    });
};

/**
 * A short notice at the bottom of the screen that goes away by itself.
 * options: { type: 'success' | 'error' | 'info' = 'success', duration }
 */
export const notify = (message, options = {}) => {
    if (!message) return;
    if (!host) {
        if (options.type === 'error') window.alert(message);
        return;
    }
    host({ kind: 'toast', message, type: options.type || 'success', duration: options.duration });
};

/** A validation error or failure. Shown as an error notice; resolves straight away. */
export const showAlert = (message, options = {}) => {
    notify(message, { ...options, type: options.type || 'error' });
    return Promise.resolve();
};
