import { tStatic } from '../locales';

/** Registers the service worker, which keeps the site for when there is no internet. */
export const startServiceWorker = () => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    window.addEventListener('load', () => {
        navigator.serviceWorker
            .register('/sw.js')
            .then((registration) => {
                console.log(tStatic('logs.swRegistered', undefined), registration.scope);
            })
            .catch((error) => {
                console.warn(tStatic('logs.swFailed', undefined), error);
            });
    });
};
