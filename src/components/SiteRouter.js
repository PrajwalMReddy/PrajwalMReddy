import React, { useLayoutEffect, useMemo, useState } from 'react';
import { BrowserRouter, NavigationType, Router, createPath, parsePath } from 'react-router-dom';
import { adminHostPath, isAdminHost, isOtherHost, siteHref } from '../utils/siteUrls';

const readLocation = () => ({
    pathname: adminHostPath(window.location.pathname),
    search: window.location.search,
    hash: window.location.hash,
    state: window.history.state?.usr ?? null,
    key: window.history.state?.key ?? 'default',
});

const toHref = (to) => siteHref(createPath(typeof to === 'string' ? parsePath(to) : to));

// BrowserRouter for the admin host, where /admin/notes has the address /notes (see siteUrls.js).
const AdminHostRouter = ({ children, future }) => {
    const [current, setCurrent] = useState(() => ({
        location: readLocation(),
        action: NavigationType.Pop,
    }));

    const navigator = useMemo(() => {
        const go = (method, action) => (to, state) => {
            const href = toHref(to);
            if (isOtherHost(href)) {
                window.location[action === NavigationType.Replace ? 'replace' : 'assign'](href);
                return;
            }
            const key = Math.random().toString(36).slice(2, 10);
            window.history[method]({ usr: state, key }, '', href);
            setCurrent({ location: readLocation(), action });
        };
        return {
            createHref: toHref,
            push: go('pushState', NavigationType.Push),
            replace: go('replaceState', NavigationType.Replace),
            go: (delta) => window.history.go(delta),
        };
    }, []);

    useLayoutEffect(() => {
        const onPopState = () => setCurrent({ location: readLocation(), action: NavigationType.Pop });
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, []);

    return (
        <Router
            location={current.location}
            navigationType={current.action}
            navigator={navigator}
            future={future}
        >
            {children}
        </Router>
    );
};

const SiteRouter = isAdminHost() ? AdminHostRouter : BrowserRouter;

export default SiteRouter;
