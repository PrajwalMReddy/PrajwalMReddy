import React from 'react';
import {Navigate, Outlet, Route} from 'react-router-dom';
import {AuthProvider} from '../../utils/AuthContext';
import ProtectedRoute from './ProtectedRoute';
import DesktopCapture from './DesktopCapture';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';
import CmsAdmin from './CmsAdmin';
import KonamiAdmin from './KonamiAdmin';
import BudgetAdmin from './BudgetAdmin';
import TodoAdmin from './TodoAdmin';
import NotesAdmin from './NotesAdmin';
import NetworkingAdmin from './NetworkingAdmin';
import LibraryAdmin from './LibraryAdmin';
import ScreenTimeAdmin from './ScreenTimeAdmin';
import ChangelogAdmin from './ChangelogAdmin';
import AdminNotFound from './AdminNotFound';

// Only in the full app (src/index.js); the public site's own file (src/site.js) leaves these out.
export const adminRoutes = (
    <Route element={<AuthProvider><Outlet/></AuthProvider>}>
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
    </Route>
);
