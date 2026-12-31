import { lazy } from 'react';

const KEY = 'reloaded_for_page';

const alreadyReloaded = () => {
    try {
        if (sessionStorage.getItem(KEY)) return true;
        sessionStorage.setItem(KEY, '1');
        return false;
    } catch {
        return true;
    }
};

/**
 * A page whose code is loaded when it is first opened. A tab that was open while the site was
 * updated asks for code that is no longer there: it reloads once, and gets the new version.
 */
export const lazyPage = (load) => lazy(() => load().then((page) => {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        /* ignore */
    }
    return page;
}, (error) => {
    if (!navigator.onLine || alreadyReloaded()) throw error;
    window.location.reload();
    return new Promise(() => {});
}));
