/**
 * The public site (site.js), without the admin pages. Pages with much code of their own, such as
 * the game, load it when they are opened.
 * New public pages go in src/pages.js too.
 */
import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import Home from './components/Home';
import Projects from './components/Projects';
import Blog from './components/Blog';
import Now from './components/Now';
import Updates from './components/Updates';
import Photography from './components/Photography';
import Contact from './components/Contact';
import NotFound from './components/NotFound';
import Experience from './components/Experience';
// In the same order as in index.js. "?public" keeps only what the public pages use (scripts/public-css-loader.js).
import './styles.css';
import './blog.css';
import './research.css';
import './admin.css?public';
import './admin-theme.css?public';
import './theme.css';
import './small-screens.css';
import './site.css';
import { lazyPage } from './utils/lazyPage';
import { startServiceWorker } from './utils/start';

const pages = {
    Home, Projects, Blog, Now, Updates, Photography, Contact, NotFound, Experience,
    BlogPost: lazyPage(() => import(/* webpackChunkName: "blog-post" */ './components/BlogPost')),
    Research: lazyPage(() => import(/* webpackChunkName: "research" */ './components/Research')),
    ResearchPost: lazyPage(() => import(/* webpackChunkName: "research" */ './components/ResearchPost')),
    BengaluruTeluguDictionary: lazyPage(() => import(/* webpackChunkName: "telugu-dictionary" */ './components/BengaluruTeluguDictionary')),
    KannadaDisco: lazyPage(() => import(/* webpackChunkName: "kannadadisco" */ './components/KannadaDisco')),
    Konami: lazyPage(() => import(/* webpackChunkName: "konami" */ './components/Konami')),
};

createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <App pages={pages} />
    </React.StrictMode>
);

startServiceWorker();
