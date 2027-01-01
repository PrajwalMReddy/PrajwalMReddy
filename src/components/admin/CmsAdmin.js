import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import CmsHome from './cms/CmsHome';
import CmsAbout from './cms/CmsAbout';
import CmsProjects from './cms/CmsProjects';
import CmsExperiences from './cms/CmsExperiences';
import CmsBlog from './cms/CmsBlog';
import CmsResearch from './cms/CmsResearch';
import CmsPhotography from './cms/CmsPhotography';
import CmsNow from './cms/CmsNow';
import CmsUpdates from './cms/CmsUpdates';
import { useContent } from '../../utils/ContentContext';
import LoadError from '../LoadError';
import { notify } from '../../utils/adminDialog';
import { saveSection, savesSettled, unsavedSections } from './cms/cmsSaves';
import '../../cms.css';

// Same order as the site's menu: Home, Projects (with Experiences and Research), Blog, Photography, Updates, Collections, About.
const TABS = [
    { id: 'home', labelKey: 'admin.tabs.home' },
    { id: 'projects', labelKey: 'admin.tabs.projects' },
    { id: 'experiences', labelKey: 'admin.tabs.experiences' },
    { id: 'research', labelKey: 'admin.tabs.research' },
    { id: 'blog', labelKey: 'admin.tabs.blog' },
    { id: 'photography', labelKey: 'admin.tabs.photography' },
    { id: 'updates', labelKey: 'admin.tabs.updates' },
    { id: 'collections', labelKey: 'admin.tabs.now' },
    { id: 'about', labelKey: 'admin.tabs.about' },
];

const VALID_TAB_IDS = TABS.map((t) => t.id);

const CmsAdmin = () => {
    const { t, formatNumber } = useContent();
    // t is a new function whenever the site's content reloads (which a save triggers).
    // Loading reads it through a ref so a save doesn't reload every tab and reset the editor.
    const tRef = useRef(t);
    tRef.current = t;
    const { tab: urlTab } = useParams();
    const navigate = useNavigate();

    const initialTab = urlTab && VALID_TAB_IDS.includes(urlTab.toLowerCase()) ? urlTab.toLowerCase() : 'home';
    const [activeTab, setActiveTab] = useState(initialTab);
    const [contentData, setContentData] = useState({
        home: null,
        about: null,
        projects: null,
        experiences: null,
        blog: null,
        quotes: null,
        research: null,
        photography: null,
        now: null,
        updates: null,
    });
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const tabsRef = useRef(null);
    const shownTab = useRef(activeTab);

    // On a phone the tabs scroll sideways: bring the open one into view.
    useEffect(() => {
        const bar = tabsRef.current;
        const open = bar?.querySelector('.active');
        if (!open) return;
        const from = open.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft;
        const slide = shownTab.current !== activeTab && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        shownTab.current = activeTab;
        bar.scrollTo({ left: from - (bar.clientWidth - open.offsetWidth) / 2, behavior: slide ? 'smooth' : 'auto' });
    }, [activeTab, loading]);

    const loadAllContent = useCallback(async () => {
        setLoading(true);
        try {
            await savesSettled();
            const [homeRes, aboutRes, projRes, expRes, blogRes, quotesRes, resRes, photoRes, nowRes, updatesRes] = await Promise.all([
                fetch('/api/cms/content?type=home', { credentials: 'include' }),
                fetch('/api/cms/content?type=about', { credentials: 'include' }),
                fetch('/api/cms/content?type=projects', { credentials: 'include' }),
                fetch('/api/cms/content?type=experiences', { credentials: 'include' }),
                fetch('/api/cms/content?type=blog', { credentials: 'include' }),
                fetch('/api/cms/content?type=quotes', { credentials: 'include' }),
                fetch('/api/cms/content?type=research', { credentials: 'include' }),
                fetch('/api/cms/content?type=photography', { credentials: 'include' }),
                fetch('/api/cms/content?type=now', { credentials: 'include' }),
                fetch('/api/cms/content?type=updates', { credentials: 'include' }),
            ]);

            const responses = [homeRes, aboutRes, projRes, expRes, blogRes, quotesRes, resRes, photoRes, nowRes, updatesRes];
            if (responses.some((res) => !res.ok)) throw new Error('load failed'); // an empty form could be saved over what is there

            const [home, about, projects, experiences, blog, quotes, research, photography, now, updates] = await Promise.all(responses.map((res) => res.json()));

            setContentData({
                home,
                about,
                projects,
                experiences,
                blog,
                quotes,
                research,
                photography,
                now,
                updates,
                ...unsavedSections(),
            });
            setLoadFailed(false);
        } catch (err) {
            console.error(tRef.current('logs.cmsLoadError'), err);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        document.title = t('pageTitles.adminCms');
    }, [t]);

    useEffect(() => {
        loadAllContent();
    }, [loadAllContent]);

    useEffect(() => {
        if (urlTab && VALID_TAB_IDS.includes(urlTab.toLowerCase())) {
            setActiveTab(urlTab.toLowerCase());
        } else if (!urlTab) {
            setActiveTab('home');
        }
    }, [urlTab]);

    const handleTabClick = (tabId) => {
        setActiveTab(tabId);
        navigate(`/admin/cms/${tabId}`);
    };

    const showToast = (message, type = 'success') => notify(message, { type });

    // The list on the page changes at once; the saving itself goes on behind it (cms/cmsSaves.js).
    const handleSaveTabContent = (updatedData, successMessage, targetType) => {
        setContentData((prev) => ({ ...prev, [targetType]: updatedData }));
        saveSection(targetType, updatedData, successMessage, {
            onSaved: (type, messages) => {
                // Notify live application context to refresh local metadata
                window.dispatchEvent(new Event('cms-content-updated'));
                showToast(messages[messages.length - 1] || tRef.current('admin.autoSave.saved'));
            },
            onFailed: (type, err) => {
                console.error(tRef.current('logs.cmsSaveError').replace('{type}', type), err);
                showToast(tRef.current('admin.autoSave.failed'), 'error');
            },
        });
    };

    const getTabBadge = (tabId) => {
        // The Collections tab's content is stored as "now"
        if (!contentData[tabId === 'collections' ? 'now' : tabId]) return null;
        if (tabId === 'home') {
            const count = contentData.home?.skills?.length || 0;
            return count;
        }
        if (tabId === 'about') {
            const count = contentData.about?.links?.length || 0;
            return count;
        }
        if (tabId === 'projects') {
            const count = contentData.projects?.projects?.length || 0;
            return count;
        }
        if (tabId === 'experiences') {
            const count = contentData.experiences?.experiences?.length || 0;
            return count;
        }
        if (tabId === 'blog') {
            return Array.isArray(contentData.blog) ? contentData.blog.length : 0;
        }
        if (tabId === 'research') {
            return Array.isArray(contentData.research) ? contentData.research.length : 0;
        }
        if (tabId === 'collections') {
            return (contentData.now?.sections || []).reduce((sum, s) => sum + (s.items?.length || 0), 0);
        }
        if (tabId === 'updates') {
            return contentData.updates.items?.length || 0;
        }
        if (tabId === 'photography') {
            return Array.isArray(contentData.photography)
                ? contentData.photography.length
                : (contentData.photography?.en?.length || 0);
        }
        return null;
    };

    return (
        <AdminLayout title={t('admin.titles.cms')}>
            {/* Subtabs Bar matching Budget & Todo */}
            <div className="admin-tabs" data-shortcut="tabs" ref={tabsRef}>
                {TABS.map((tab) => {
                    const badge = getTabBadge(tab.id);
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            className={activeTab === tab.id ? 'active' : ''}
                            onClick={() => handleTabClick(tab.id)}
                        >
                            <span>{t(tab.labelKey)}</span>
                            {badge !== null ? (
                                <span className="admin-tab-badge">{formatNumber(badge)}</span>
                            ) : loading && (
                                // Keeps its place, so that the tabs don't move once it is known
                                <span className="admin-tab-badge" style={{ visibility: 'hidden' }} aria-hidden="true">{formatNumber(0)}</span>
                            )}
                        </button>
                    );
                })}
            </div>

            {loading && <p className="admin-loading-text">{t('admin.messages.loading')}</p>}
            {!loading && loadFailed && (
                <LoadError centered message={t('admin.ui.cmsAdmin.couldNotLoadCmsContent')} onRetry={loadAllContent} />
            )}

            {!loading && !loadFailed && (
                <>
                    {activeTab === 'home' && (
                        <CmsHome
                            data={contentData.home}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'home')}
                        />
                    )}
                    {activeTab === 'about' && (
                        <CmsAbout
                            data={contentData.about}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'about')}
                        />
                    )}
                    {activeTab === 'projects' && (
                        <CmsProjects
                            data={contentData.projects}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'projects')}
                        />
                    )}
                    {activeTab === 'experiences' && (
                        <CmsExperiences
                            data={contentData.experiences}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'experiences')}
                        />
                    )}
                    {activeTab === 'blog' && (
                        <CmsBlog
                            data={contentData.blog}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'blog')}
                            quotesData={contentData.quotes}
                            onSaveQuotes={(data, msg) => handleSaveTabContent(data, msg, 'quotes')}
                        />
                    )}
                    {activeTab === 'research' && (
                        <CmsResearch
                            data={contentData.research}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'research')}
                        />
                    )}
                    {activeTab === 'collections' && (
                        <CmsNow
                            data={contentData.now}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'now')}
                        />
                    )}
                    {activeTab === 'updates' && (
                        <CmsUpdates
                            data={contentData.updates}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'updates')}
                        />
                    )}
                    {activeTab === 'photography' && (
                        <CmsPhotography
                            data={contentData.photography}
                            onSave={(data, msg) => handleSaveTabContent(data, msg, 'photography')}
                        />
                    )}
                </>
            )}
        </AdminLayout>
    );
};

export default CmsAdmin;
