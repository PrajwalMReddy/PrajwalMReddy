import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import './styles.css';
import { tStatic } from './locales';
import { carryOverSettings } from './utils/carryOverSettings';

const container = document.getElementById('root');
const root = createRoot(container);
carryOverSettings().then(() => root.render(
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