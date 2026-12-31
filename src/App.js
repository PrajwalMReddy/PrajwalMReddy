import React, {Suspense} from 'react';
import {Navigate, Route, Routes, useParams} from 'react-router-dom';
import Router from './components/SiteRouter';
import { ContentProvider } from './utils/ContentContext';
import {KonamiProvider, useKonami} from './utils/KonamiContext';
import KonamiListener from './components/KonamiListener';
import RainEasterEgg from './components/RainEasterEgg';
import SideNav from './components/SideNav';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';

import { tStatic } from './locales';
import { hasAdminPages } from './utils/siteUrls';

// The hidden game lives at /konami- and a code that only the site hands out
const KonamiValidator = ({Konami, NotFound}) => {
    const code = useParams().page?.match(/^konami-([0-9a-f]+)$/)?.[1];
    const {validKonamiCode} = useKonami();
    
    if (code && code === validKonamiCode) {
        return <Konami />;
    }
    return <NotFound />;
};

// Error Boundary Component
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = {hasError: false, error: null};
    }

    static getDerivedStateFromError(error) {
        return {hasError: true, error};
    }

    componentDidCatch(error, errorInfo) {
        console.error(tStatic('logs.errorBoundary', undefined), error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (<div role="alert" style={{ width: '100%', maxWidth: '40rem', margin: '0 auto', padding: '4rem 1.5rem', boxSizing: 'border-box' }}>
                <h1 style={{ color: 'var(--ui-danger)', fontSize: 'var(--ui-title-size)' }}>{tStatic('somethingWentWrong', undefined)}</h1>
                <pre style={{ marginTop: '1rem', color: 'var(--ui-text-muted)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{this.state.error?.toString()}</pre>
            </div>);
        }
        return this.props.children;
    }
}

// While a page's own code is on its way: the menu, and an empty page under it
const PageLoading = () => (
    <div id="app-root">
        <SideNav/>
        <main className="is-loading"/>
    </div>
);

/** pages: the public pages (src/pages.js or src/site.js). adminRoutes: only in the full app. */
function App({pages, adminRoutes = null}) {
    const {
        Home, Projects, Blog, BlogPost, Research, ResearchPost, Now, Updates, BengaluruTeluguDictionary,
        Photography, KannadaDisco, Contact, Experience, Konami, NotFound,
    } = pages;
    return (<ErrorBoundary>
        <ContentProvider>
            <KonamiProvider>
                <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                    <KonamiListener/>
                    <RainEasterEgg/>
                    <Suspense fallback={<PageLoading/>}>
                    <Routes>
                        <Route path="/" element={<Home/>}/>
                        <Route path="/projects" element={<Projects/>}/>
                        <Route path="/blog" element={<Blog/>}/>
                        <Route path="/blog/:slug" element={<BlogPost/>}/>
                        <Route path="/about" element={<Contact/>}/>
                        <Route path="/contact" element={<Navigate to="/about" replace/>}/>

                        <Route path="/research" element={<Research/>}/>
                        <Route path="/research/bengaluru-telugu-dictionary" element={<BengaluruTeluguDictionary/>}/>
                        <Route path="/research/:slug" element={<ResearchPost/>}/>
                        <Route path="/photography" element={<Photography/>}/>
                        <Route path="/kannadadisco" element={<KannadaDisco/>}/>
                        <Route path="/kannadadisco/:slug" element={<KannadaDisco/>}/>
                        <Route path="/updates" element={<Updates/>}/>
                        <Route path="/collections" element={<Navigate to="/collections/now" replace/>}/>
                        <Route path="/collections/now" element={<Now/>}/>
                        <Route path="/collections/archive" element={<Now key="archive" archive/>}/>
                        <Route path="/experience" element={<Experience/>}/>

                        <Route path="/:page" element={<KonamiValidator Konami={Konami} NotFound={NotFound}/>}/>

                        {/* Only on admin.prajwalmreddy.com (see siteUrls.js); a 404 on the public site */}
                        {hasAdminPages() && adminRoutes}

                        <Route path="*" element={<NotFound/>}/>
                    </Routes>
                    </Suspense>
                    <Analytics />
                    <SpeedInsights />
                </Router>
            </KonamiProvider>
        </ContentProvider>
    </ErrorBoundary>);
}

export default App;
