/**
 * In-app replacements for window.confirm / window.alert on the admin pages.
 *
 *   if (!(await confirmAction(t('…deleteConfirm…')))) return;
 *   showAlert(t('…titleRequired…'));
 *
 * Both return promises and never block the page. AdminDialogHost (mounted by AdminLayout)
 * draws them in the admin's own style and language. If no host is mounted they fall back to
 * the browser's dialogs so a caller can never get stuck.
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
 * options: { confirmLabel, cancelLabel, danger = true, detail }
 *  - confirmLabel: button text; defaults to "Delete" for danger, "OK" otherwise
 *  - detail: an optional second line under the question
 */
export const confirmAction = (message, options = {}) => {
    if (!host) return Promise.resolve(window.confirm(message));
    return new Promise((resolve) => {
        host({ kind: 'confirm', message, danger: options.danger !== false, ...options, resolve });
    });
};

/** Tell the user something (a validation error, a failure). Resolves when dismissed. */
export const showAlert = (message, options = {}) => {
    if (!host) {
        window.alert(message);
        return Promise.resolve();
    }
    return new Promise((resolve) => {
        host({ kind: 'alert', message, danger: false, ...options, resolve: () => resolve() });
    });
};
