import React from 'react';
import {Navigate, Outlet, Route, Routes, useParams} from 'react-router-dom';
import Router from './components/SiteRouter';
import { ContentProvider } from './utils/ContentContext';
import {KonamiProvider} from './utils/KonamiContext';
import {AuthProvider} from './utils/AuthContext';
import ProtectedRoute from './components/admin/ProtectedRoute';
import DesktopCapture from './components/admin/DesktopCapture';
import AdminLogin from './components/admin/AdminLogin';
import AdminDashboard from './components/admin/AdminDashboard';
import CmsAdmin from './components/admin/CmsAdmin';
import KonamiAdmin from './components/admin/KonamiAdmin';
import BudgetAdmin from './components/admin/BudgetAdmin';
import TodoAdmin from './components/admin/TodoAdmin';
import NotesAdmin from './components/admin/NotesAdmin';
import NetworkingAdmin from './components/admin/NetworkingAdmin';
import LibraryAdmin from './components/admin/LibraryAdmin';
import ScreenTimeAdmin from './components/admin/ScreenTimeAdmin';
import ChangelogAdmin from './components/admin/ChangelogAdmin';
import AdminNotFound from './components/admin/AdminNotFound';
import Home from './components/Home';
import Projects from './components/Projects';
import Blog from './components/Blog';
import BlogPost from './components/BlogPost';
import Research from './components/Research';
import Now from './components/Now';
import ResearchPost from './components/ResearchPost';
import BengaluruTeluguDictionary from './components/BengaluruTeluguDictionary';
import Photography from './components/Photography';
import KannadaDisco from './components/KannadaDisco';
import Contact from './components/Contact';
import './styles.css';
import NotFound from "./components/NotFound";
import Konami from './components/Konami';
import KonamiListener from './components/KonamiListener';
import RainEasterEgg from './components/RainEasterEgg';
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
import Experience from './components/Experience';
import {useKonami} from './utils/KonamiContext';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';

import { tStatic } from './locales';
import { hasAdminPages } from './utils/siteUrls';

// Wrapper to validate Konami code
const KonamiValidator = () => {
    const {code} = useParams();
    const {validKonamiCode} = useKonami();
    
    if (code === validKonamiCode && validKonamiCode !== null) {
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

function App() {
    return (<ErrorBoundary>
        <ContentProvider>
            <KonamiProvider>
                <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                    <KonamiListener/>
                    <RainEasterEgg/>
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
                        <Route path="/collections" element={<Navigate to="/collections/now" replace/>}/>
                        <Route path="/collections/now" element={<Now/>}/>
                        <Route path="/collections/archive" element={<Now key="archive" archive/>}/>
                        <Route path="/experience" element={<Experience/>}/>

                        <Route path="/konami/:code" element={<KonamiValidator />}/>

                        {/* Only on admin.prajwalmreddy.com (see siteUrls.js); a 404 on the public site */}
                        {hasAdminPages() && <Route element={<AuthProvider><Outlet/></AuthProvider>}>
                        <Route path="/admin/login" element={<AdminLogin />} />
                        <Route path="/admin/desktop" element={<DesktopCapture />} />
                        <Route path="/admin" element={
                            <ProtectedRoute><AdminDashboard /></ProtectedRoute>
                        } />
                        <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
                        <Route path="/admin/home" element={<Navigate to="/admin" replace />} />
                        <Route path="/admin/cms" element={
                            <ProtectedRoute><CmsAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/cms/:tab" element={
                            <ProtectedRoute><CmsAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/konami" element={
                            <ProtectedRoute><KonamiAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/content" element={<Navigate to="/admin/cms" replace />} />
                        <Route path="/admin/budget" element={
                            <ProtectedRoute><BudgetAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/budget/:tab" element={
                            <ProtectedRoute><BudgetAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/todo" element={
                            <ProtectedRoute><TodoAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/notes" element={
                            <ProtectedRoute><NotesAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/notes/:id" element={
                            <ProtectedRoute><NotesAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/networking" element={
                            <ProtectedRoute><NetworkingAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/library" element={
                            <ProtectedRoute><LibraryAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/library/:id" element={
                            <ProtectedRoute><LibraryAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/screen-time" element={
                            <ProtectedRoute><ScreenTimeAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/files/*" element={<Navigate to="/admin/library" replace />} />
                        <Route path="/admin/changelog" element={
                            <ProtectedRoute><ChangelogAdmin /></ProtectedRoute>
                        } />
                        <Route path="/admin/*" element={
                            <ProtectedRoute><AdminNotFound /></ProtectedRoute>
                        } />
                        </Route>}

                        <Route path="*" element={<NotFound/>}/>
                    </Routes>
                    <Analytics />
                    <SpeedInsights />
                </Router>
            </KonamiProvider>
        </ContentProvider>
    </ErrorBoundary>);
}

export default App;
