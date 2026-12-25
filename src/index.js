import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './styles.css';
import { tStatic } from './locales';
import { carryOverSettings } from './utils/carryOverSettings';
import { startOffline } from './utils/offline';

const container = document.getElementById('root');
const root = createRoot(container);
// Before anything is loaded. If the computer's storage doesn't answer, the app starts without it.
const offlineReady = Promise.race([
    startOffline({ copyTitle: (title) => tStatic('admin.desktop.offline.copyTitle', undefined).replace('{title}', title) }).catch(() => {}),
    new Promise((resolve) => { setTimeout(resolve, 1500); }),
]);
Promise.all([carryOverSettings(), offlineReady]).then(() => root.render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
));

// Register Service Worker for PWA
if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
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
}