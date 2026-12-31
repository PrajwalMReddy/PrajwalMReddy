/**
 * The full app (bundle.js): the admin pages and the public ones. The admin address, the desktop app
 * and localhost load it; visitors of the public site get src/site.js, which is far smaller.
 * public/index.html picks between the two.
 */
import './locales/withAdmin';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {adminRoutes} from './components/admin/AdminRoutes';
import * as pages from './pages';
import App from './App';
import './styles.css';
import './blog.css';
import './research.css';
import './admin.css';
import './cms.css';
import './konami-admin.css';
import './admin-theme.css';
import './admin-changelog.css';
import './admin-note-widgets.css';
import './admin-shortcuts.css';
import './admin-timeline.css';
import './theme.css';
import './small-screens.css';
import './site.css';
import { tStatic } from './locales';
import { carryOverSettings } from './utils/carryOverSettings';
import { startOffline } from './utils/offline';
import { startServiceWorker } from './utils/start';

const container = document.getElementById('root');
const root = createRoot(container);
// Before anything is loaded. If the computer's storage doesn't answer, the app starts without it.
const offlineReady = Promise.race([
    startOffline({ copyTitle: (title) => tStatic('admin.desktop.offline.copyTitle', undefined).replace('{title}', title) }).catch(() => {}),
    new Promise((resolve) => { setTimeout(resolve, 1500); }),
]);
Promise.all([carryOverSettings(), offlineReady]).then(() => root.render(
    <React.StrictMode>
        <App pages={pages} adminRoutes={adminRoutes} />
    </React.StrictMode>
));

startServiceWorker();
