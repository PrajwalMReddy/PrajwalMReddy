import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import { siteHref } from '../../utils/siteUrls';

// Shown for any /admin/... address that is not an admin page. Keeps the admin header and
// menu, and offers the admin pages instead of the public site's 404.
const ADMIN_PAGES = [
    { to: '/admin', label: 'admin.nav.admin' },
    { to: '/admin/todo', label: 'admin.nav.todo' },
    { to: '/admin/notes', label: 'admin.nav.notes' },
    { to: '/admin/budget', label: 'admin.nav.budget' },
    { to: '/admin/networking', label: 'admin.nav.networking' },
    { to: '/admin/library', label: 'admin.nav.library' },
    { to: '/admin/screen-time', label: 'admin.nav.screenTime' },
    { to: '/admin/cms', label: 'admin.nav.cms' },
    { to: '/admin/konami', label: 'admin.nav.konami' },
];

const AdminNotFound = () => {
    const { t } = useContent();
    const { pathname } = useLocation();

    return (
        <AdminLayout title={t('admin.notFound.title')} documentTitle={t('pageTitles.adminNotFound')}>
            <section className="admin-not-found">
                <p className="admin-not-found-code" aria-hidden="true">{t('admin.notFound.code')}</p>
                <p className="admin-not-found-message">
                    {t('admin.notFound.message')} <code className="admin-not-found-path">{siteHref(pathname)}</code>
                </p>
                <h2 className="admin-not-found-subheading">{t('admin.notFound.goTo')}</h2>
                <ul className="admin-not-found-links">
                    {ADMIN_PAGES.map((page) => (
                        <li key={page.to}>
                            <Link to={page.to}>{t(page.label)}</Link>
                        </li>
                    ))}
                </ul>
            </section>
        </AdminLayout>
    );
};

export default AdminNotFound;
