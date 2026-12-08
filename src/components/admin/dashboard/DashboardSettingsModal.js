import React, { useState, useEffect } from 'react';
import { dashboardApi } from '../../../utils/dashboardApi';
import { useContent } from '../../../utils/ContentContext';
import DataSettingsTab from './DataSettingsTab';
import { showAlert } from '../../../utils/adminDialog';

const DashboardSettingsModal = ({ isOpen, onClose, initialTab = 'data', onSettingsSaved }) => {
    const { t } = useContent();
    const [activeTab, setActiveTab] = useState(initialTab);
    const [settings, setSettings] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState(null); // 'success' | 'error' | null
    const [saveMessage, setSaveMessage] = useState('');
    const [testingCalendar, setTestingCalendar] = useState(false);
    const [calendarTestResult, setCalendarTestResult] = useState(null);
    const [showAdvancedCalendar, setShowAdvancedCalendar] = useState(false);

    // Weather location verification & GPS states
    const [verifyingLocation, setVerifyingLocation] = useState(false);
    const [locationTestResult, setLocationTestResult] = useState(null);
    const [detectingGps, setDetectingGps] = useState(false);

    // New custom feed form state
    const [newFeed, setNewFeed] = useState({ name: '', url: '', badge: '' });
    const [customFeedError, setCustomFeedError] = useState('');

    // Following (authors and publications) form state
    const emptyFollow = { type: 'author', name: '', domain: '', feedUrl: '' };
    const [newFollow, setNewFollow] = useState(emptyFollow);
    const [followError, setFollowError] = useState('');

    // Tag System state
    const [tagSearchTerm, setTagSearchTerm] = useState('');
    const [newTagName, setNewTagName] = useState('');
    const [tagError, setTagError] = useState('');

    useEffect(() => {
        if (initialTab) {
            setActiveTab(initialTab);
        }
    }, [initialTab]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (!isOpen) return;

        let isMounted = true;
        setLoading(true);
        setSaveStatus(null);
        setCalendarTestResult(null);
        setLocationTestResult(null);

        dashboardApi.getSettings({ fresh: 'true' })
            .then((data) => {
                if (isMounted) {
                    setSettings(data);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (isMounted) {
                    console.error('Failed to load dashboard settings:', err);
                    setSaveStatus('error');
                    setSaveMessage(err.message || t('admin.settings.loadFailed'));
                    setLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSave = async () => {
        if (!settings) return;
        setSaving(true);
        setSaveStatus(null);

        try {
            const cleanTags = getEffectiveTags();
            const settingsToSave = {
                ...settings,
                calendar: {
                    ...settings.calendar,
                    enabled: true,
                },
                news: {
                    ...settings.news,
                    tags: cleanTags,
                    enabled: true,
                },
            };
            const res = await dashboardApi.updateSettings(settingsToSave);
            setSaveStatus('success');
            setSaveMessage(t('admin.settings.saved'));
            if (res?.settings) {
                setSettings(res.settings);
            }
            if (onSettingsSaved) {
                onSettingsSaved(res?.settings || settingsToSave);
            }
            setTimeout(() => {
                setSaveStatus(null);
            }, 3000);
        } catch (err) {
            setSaveStatus('error');
            setSaveMessage(err.message || t('admin.settings.saveFailed'));
        } finally {
            setSaving(false);
        }
    };


    const handleTestCalendar = async () => {
        const icsUrl = settings?.calendar?.icsUrl;
        if (!icsUrl) {
            setCalendarTestResult({ success: false, error: t('admin.settings.calendar.icsRequired') });
            return;
        }

        setTestingCalendar(true);
        setCalendarTestResult(null);

        try {
            const res = await dashboardApi.testCalendarFeed(icsUrl);
            setCalendarTestResult(res);
        } catch (err) {
            setCalendarTestResult({ success: false, error: err.message || t('admin.settings.calendar.testFailed') });
        } finally {
            setTestingCalendar(false);
        }
    };

    const handleAddCustomFeed = (e) => {
        e.preventDefault();
        setCustomFeedError('');

        if (!newFeed.name.trim() || !newFeed.url.trim()) {
            setCustomFeedError(t('admin.settings.news.customFeedRequired'));
            return;
        }

        const customFeeds = Array.isArray(settings?.news?.customFeeds) ? [...settings.news.customFeeds] : [];
        customFeeds.push({
            id: `feed_${Date.now()}`,
            name: newFeed.name.trim(),
            url: newFeed.url.trim(),
            badge: (newFeed.badge || newFeed.name.slice(0, 6)).toUpperCase().trim(),
            enabled: true,
        });

        setSettings({
            ...settings,
            news: {
                ...settings.news,
                customFeeds,
            },
        });

        setNewFeed({ name: '', url: '', badge: '' });
    };

    const handleRemoveCustomFeed = (feedId) => {
        const customFeeds = (settings?.news?.customFeeds || []).filter((f) => f.id !== feedId);
        setSettings({
            ...settings,
            news: {
                ...settings.news,
                customFeeds,
            },
        });
    };

    const setFollowing = (following) => {
        setSettings((prev) => ({
            ...prev,
            news: { ...prev.news, following },
        }));
    };

    const handleAddFollow = (e) => {
        e.preventDefault();
        setFollowError('');

        const name = newFollow.name.trim();
        const domain = newFollow.domain.trim();
        const feedUrl = newFollow.feedUrl.trim();
        if (newFollow.type === 'author' ? !name : !(domain || feedUrl)) {
            setFollowError(t(newFollow.type === 'author'
                ? 'admin.settings.news.followAuthorRequired'
                : 'admin.settings.news.followPublicationRequired'));
            return;
        }

        setFollowing([
            ...(settings?.news?.following || []),
            {
                id: `follow_${Date.now()}`,
                type: newFollow.type,
                name: name || domain,
                domain,
                feedUrl,
                enabled: true,
            },
        ]);
        setNewFollow({ ...emptyFollow, type: newFollow.type });
    };

    const handleRemoveFollow = (id) => {
        setFollowing((settings?.news?.following || []).filter((entry) => entry.id !== id));
    };

    const handleToggleFollow = (id) => {
        setFollowing((settings?.news?.following || []).map((entry) => (
            entry.id === id ? { ...entry, enabled: entry.enabled === false } : entry
        )));
    };

    const getEffectiveTags = () => {
        const raw = Array.isArray(settings?.news?.tags) ? settings.news.tags : [];
        return raw.map((tag) => {
            const cleanLabel = (tag.label || tag.name || '').replace(/^#+/, '').trim();
            const cleanQuery = (tag.query || cleanLabel).replace(/^#+/, '').trim();
            if (tag.label !== cleanLabel || tag.query !== cleanQuery) {
                return { ...tag, label: cleanLabel, query: cleanQuery };
            }
            return tag;
        });
    };

    const handleToggleTag = (tagId) => {
        const currentTags = getEffectiveTags();
        const updatedTags = currentTags.map((tag) => {
            if (tag.id === tagId) {
                return { ...tag, enabled: tag.enabled === false };
            }
            return tag;
        });

        setSettings({
            ...settings,
            news: {
                ...settings?.news,
                tags: updatedTags,
            },
        });
    };

    const handleAddTag = (e) => {
        e.preventDefault();
        setTagError('');

        const cleanName = newTagName.trim().replace(/^#+/, '').trim();
        if (!cleanName) {
            setTagError(t('admin.settings.news.tagRequired'));
            return;
        }

        const currentTags = [...getEffectiveTags()];
        if (currentTags.some((tag) => (tag.label || tag.name || '').replace(/^#+/, '').trim().toLowerCase() === cleanName.toLowerCase())) {
            setTagError(t('admin.settings.news.tagExists'));
            return;
        }

        const id = `tag_${Date.now()}`;
        currentTags.push({
            id,
            label: cleanName,
            enabled: true,
            query: cleanName,
        });

        setSettings({
            ...settings,
            news: {
                ...settings?.news,
                tags: currentTags,
            },
        });

        setNewTagName('');
    };

    const handleRemoveTag = (tagId) => {
        const currentTags = getEffectiveTags();
        const updatedTags = currentTags.filter((tag) => tag.id !== tagId);

        setSettings({
            ...settings,
            news: {
                ...settings?.news,
                tags: updatedTags,
            },
        });
    };

    const handleEnableAllTags = () => {
        const currentTags = getEffectiveTags();
        const updatedTags = currentTags.map((tag) => ({ ...tag, enabled: true }));

        setSettings({
            ...settings,
            news: {
                ...settings?.news,
                tags: updatedTags,
            },
        });
    };

    const handleDisableAllTags = () => {
        const currentTags = getEffectiveTags();
        const updatedTags = currentTags.map((tag) => ({ ...tag, enabled: false }));

        setSettings({
            ...settings,
            news: {
                ...settings?.news,
                tags: updatedTags,
            },
        });
    };



    const handleVerifyLocation = async (overrideLoc) => {
        const rawLoc = overrideLoc !== undefined ? overrideLoc : (settings?.weather?.defaultLocation || '');
        const locToTest = rawLoc.trim();
        if (!locToTest) {
            setLocationTestResult({
                success: false,
                error: t('admin.settings.weather.locationEmptyError'),
            });
            return;
        }

        setVerifyingLocation(true);
        setLocationTestResult(null);

        try {
            const res = await dashboardApi.testLocation(locToTest);
            if (res?.success) {
                setLocationTestResult({
                    success: true,
                    location: res.location,
                    latitude: res.latitude,
                    longitude: res.longitude,
                    country: res.country,
                    countryCode: res.countryCode,
                });
            } else {
                setLocationTestResult({
                    success: false,
                    error: res?.error || t('admin.settings.weather.locationNotFound', { location: locToTest }),
                });
            }
        } catch (err) {
            setLocationTestResult({
                success: false,
                error: err.message || t('admin.settings.weather.locationError'),
            });
        } finally {
            setVerifyingLocation(false);
        }
    };



    const handleClearCoordinates = () => {
        setSettings({
            ...settings,
            weather: {
                ...settings?.weather,
                latitude: null,
                longitude: null,
            },
        });
    };

    const handleDetectGps = () => {
        if (!navigator.geolocation) {
            showAlert(t('admin.settings.weather.geolocationUnsupported'));
            return;
        }

        setDetectingGps(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                const roundedLat = Math.round(latitude * 10000) / 10000;
                const roundedLon = Math.round(longitude * 10000) / 10000;

                let detectedCity = null;
                try {
                    const res = await fetch(
                        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${roundedLat}&longitude=${roundedLon}&localityLanguage=en`
                    );
                    if (res.ok) {
                        const data = await res.json();
                        const parts = [data.city || data.locality, data.principalSubdivision, data.countryCode].filter(Boolean);
                        if (parts.length > 0) {
                            detectedCity = parts.join(', ');
                        }
                    }
                } catch (_) {}

                setSettings((prev) => ({
                    ...prev,
                    weather: {
                        ...prev.weather,
                        latitude: roundedLat,
                        longitude: roundedLon,
                        defaultLocation: detectedCity || prev.weather?.defaultLocation || '',
                    },
                }));

                setLocationTestResult({
                    success: true,
                    location: detectedCity
                        ? t('admin.settings.weather.gpsDetected', { city: detectedCity })
                        : t('admin.settings.weather.gpsCoordinates', { lat: roundedLat, lon: roundedLon }),
                    latitude: roundedLat,
                    longitude: roundedLon,
                });
                setDetectingGps(false);
            },
            (err) => {
                setDetectingGps(false);
                showAlert(t('admin.settings.weather.geolocationError', { message: err.message }));
            },
            { timeout: 10000 }
        );
    };

    return (
        <div className="admin-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
            <div
                className="admin-settings-modal-card"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Modal Header */}
                <header className="admin-settings-modal-header">
                    <div>
                        <h2 className="admin-settings-modal-title">
                            {activeTab === 'data'
                                ? t('admin.settings.data.title')
                                : t('admin.settings.title')}
                        </h2>
                        <p className="admin-settings-modal-subtitle">
                            {activeTab === 'data'
                                ? t('admin.settings.data.subtitle')
                                : t('admin.settings.subtitle')}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="admin-settings-close-btn"
                        onClick={onClose}
                        aria-label={t('admin.settings.close')}
                    >
                        &times;
                    </button>
                </header>

                {/* Tabs Navigation */}
                <div className="admin-settings-tabs-row" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'data'}
                        className={`admin-settings-tab-btn ${activeTab === 'data' ? 'active' : ''}`}
                        onClick={() => setActiveTab('data')}
                    >
                        <span>{t('admin.settings.tabs.data')}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'calendar'}
                        className={`admin-settings-tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
                        onClick={() => setActiveTab('calendar')}
                    >
                        <span>{t('admin.settings.tabs.calendar')}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'news'}
                        className={`admin-settings-tab-btn ${activeTab === 'news' ? 'active' : ''}`}
                        onClick={() => setActiveTab('news')}
                    >
                        <span>{t('admin.settings.tabs.news')}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'weather'}
                        className={`admin-settings-tab-btn ${activeTab === 'weather' ? 'active' : ''}`}
                        onClick={() => setActiveTab('weather')}
                    >
                        <span>{t('admin.settings.tabs.weather')}</span>
                    </button>
                </div>

                {/* Status Notifications */}
                {saveStatus && (
                    <div className={`admin-settings-alert ${saveStatus === 'success' ? 'is-success' : 'is-error'}`}>
                        <span>{saveMessage}</span>
                    </div>
                )}

                {/* Body Content */}
                <div className="admin-settings-modal-body">
                    {activeTab === 'data' ? (
                        <DataSettingsTab />
                    ) : loading ? (
                        <div className="admin-settings-loading">
                            <div className="admin-settings-loading-spinner" />
                            <div>{t('admin.settings.loading')}</div>
                        </div>
                    ) : settings ? (
                        <>
                            {/* TAB 1: CALENDAR */}
                            {activeTab === 'calendar' && (
                                <div className="admin-settings-section">
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header">
                                            <h4 className="admin-settings-card-title">
                                                {t('admin.settings.calendar.cardTitle')}
                                            </h4>
                                        </div>

                                        <div className="admin-settings-field-group">
                                            <label className="admin-settings-label">
                                                {t('admin.settings.calendar.icsUrlLabel')}
                                                <span className="admin-settings-required"> *</span>
                                            </label>
                                            <div className="admin-settings-input-action-row">
                                                <input
                                                    type="url"
                                                    className="admin-settings-input"
                                                    placeholder={t('admin.settings.calendar.icsUrlPlaceholder')}
                                                    value={settings.calendar?.icsUrl || ''}
                                                    onChange={(e) =>
                                                        setSettings({
                                                            ...settings,
                                                            calendar: { ...settings.calendar, icsUrl: e.target.value },
                                                        })
                                                    }
                                                />
                                                <button
                                                    type="button"
                                                    className="admin-settings-btn-secondary"
                                                    onClick={handleTestCalendar}
                                                    disabled={testingCalendar || !settings.calendar?.icsUrl?.trim()}
                                                >
                                                    {testingCalendar ? t('admin.settings.testing') : t('admin.settings.test')}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Test Result Indicator */}
                                        {calendarTestResult && (
                                            <div className={`admin-settings-test-pill ${calendarTestResult.success ? 'is-success' : 'is-error'}`}>
                                                {calendarTestResult.success ? (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                                                        <span>{calendarTestResult.message || t('admin.settings.calendar.feedVerified', { count: calendarTestResult.eventCount })}</span>
                                                    </span>
                                                ) : (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                                        <span>{calendarTestResult.error || t('admin.settings.calendar.testFailed')}</span>
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        {/* Advanced Option Toggle (collapsible for web URL override) */}
                                        <div className="admin-settings-advanced-block">
                                            <button
                                                type="button"
                                                className="admin-settings-advanced-link"
                                                onClick={() => setShowAdvancedCalendar(!showAdvancedCalendar)}
                                            >
                                                <span>{showAdvancedCalendar ? '▾' : '▸'}</span>
                                                <span>{showAdvancedCalendar ? t('admin.settings.calendar.advancedToggleHide') : t('admin.settings.calendar.advancedToggleShow')}</span>
                                            </button>

                                            {showAdvancedCalendar && (
                                                <div className="admin-settings-field-group" style={{ marginTop: '0.75rem' }}>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.calendar.htmlUrlLabel')}
                                                    </label>
                                                    <input
                                                        type="url"
                                                        className="admin-settings-input"
                                                        placeholder={t('admin.settings.calendar.htmlUrlPlaceholder')}
                                                        value={settings.calendar?.htmlUrl || ''}
                                                        onChange={(e) =>
                                                            setSettings({
                                                                ...settings,
                                                                calendar: { ...settings.calendar, htmlUrl: e.target.value },
                                                            })
                                                        }
                                                    />
                                                    <p className="admin-settings-help-text">
                                                        {t('admin.settings.calendar.htmlUrlHelp')}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* TAB 2: NEWS */}
                            {activeTab === 'news' && (() => {
                                const effectiveTags = getEffectiveTags();
                                const activeCount = effectiveTags.filter((tag) => tag.enabled !== false).length;

                                // Filter tags by search term
                                const filteredTags = effectiveTags.filter((tag) => {
                                    if (!tagSearchTerm.trim()) return true;
                                    const term = tagSearchTerm.toLowerCase().trim().replace(/^#+/, '');
                                    const tagText = (tag.label || tag.name || '').replace(/^#+/, '').toLowerCase();
                                    return tagText.includes(term);
                                });

                                return (
                                <div className="admin-settings-section">
                                    {/* Card 1: Topic Tags & Interests */}
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header">
                                            <div className="admin-settings-card-header-left">
                                                <h4 className="admin-settings-card-title">
                                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#0284c7' }}>
                                                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                                        <line x1="7" y1="7" x2="7.01" y2="7" />
                                                    </svg>
                                                    {t('admin.settings.news.tagsTitle')}
                                                </h4>
                                                <p className="admin-settings-help-text" style={{ margin: '0.25rem 0 0 0' }}>
                                                    {t('admin.settings.news.tagsHelp')}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Tag Toolbar (only shown when tags exist) */}
                                        {effectiveTags.length > 0 && (
                                            <div className="admin-settings-tag-toolbar">
                                                <div className="admin-settings-tag-search-box">
                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                                                        <circle cx="11" cy="11" r="8" />
                                                        <path d="m21 21-4.3-4.3" />
                                                    </svg>
                                                    <input
                                                        type="text"
                                                        className="admin-settings-tag-search-input"
                                                        placeholder={t('admin.settings.news.searchTags')}
                                                        value={tagSearchTerm}
                                                        onChange={(e) => setTagSearchTerm(e.target.value)}
                                                    />
                                                    {tagSearchTerm && (
                                                        <button
                                                            type="button"
                                                            className="admin-settings-tag-search-clear"
                                                            onClick={() => setTagSearchTerm('')}
                                                            aria-label={t('admin.settings.news.clearSearch')}
                                                        >
                                                            &times;
                                                        </button>
                                                    )}
                                                </div>

                                                <div className="admin-settings-tag-toolbar-actions">
                                                    <span className={`admin-settings-tag-count-badge ${activeCount > 0 ? 'has-active' : ''}`}>
                                                        <span className="admin-settings-tag-count-dot" />
                                                        {activeCount} / {effectiveTags.length} {t('admin.settings.news.tagsActive')}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="admin-settings-tag-action-btn"
                                                        onClick={handleEnableAllTags}
                                                        disabled={effectiveTags.length === 0}
                                                        title={t('admin.settings.news.selectAllHelp')}
                                                    >
                                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="20 6 9 17 4 12" />
                                                        </svg>
                                                        {t('admin.settings.news.selectAll')}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="admin-settings-tag-action-btn"
                                                        onClick={handleDisableAllTags}
                                                        disabled={effectiveTags.length === 0}
                                                        title={t('admin.settings.news.clearAllHelp')}
                                                    >
                                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <line x1="18" y1="6" x2="6" y2="18" />
                                                            <line x1="6" y1="6" x2="18" y2="18" />
                                                        </svg>
                                                        {t('admin.settings.news.clearAll')}
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Interactive Tag Cloud OR Clean Empty State */}
                                        {effectiveTags.length === 0 ? (
                                            <div className="admin-settings-tag-empty-state">
                                                <div className="admin-settings-tag-empty-icon">
                                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                                        <line x1="7" y1="7" x2="7.01" y2="7" />
                                                    </svg>
                                                </div>
                                                <div className="admin-settings-tag-empty-text">
                                                    <h5 className="admin-settings-tag-empty-title">
                                                        {t('admin.settings.news.noTagsTitle')}
                                                    </h5>
                                                    <p className="admin-settings-tag-empty-desc">
                                                        {t('admin.settings.news.noTagsHelp')}
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="admin-settings-tag-cloud">
                                                {filteredTags.map((tag) => {
                                                    const isEnabled = tag.enabled !== false;
                                                    const tagTitle = (tag.label || tag.name || '').replace(/^#+/, '').trim();
                                                    return (
                                                        <button
                                                            type="button"
                                                            key={tag.id}
                                                            className={`admin-settings-tag-chip ${isEnabled ? 'is-active' : 'is-inactive'}`}
                                                            onClick={() => handleToggleTag(tag.id)}
                                                            title={isEnabled ? t('admin.settings.news.clickToDisableTag') : t('admin.settings.news.clickToEnableTag')}
                                                            aria-pressed={isEnabled}
                                                        >
                                                            <span className="admin-settings-tag-chip-indicator">
                                                                {isEnabled ? (
                                                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                                        <polyline points="20 6 9 17 4 12" />
                                                                    </svg>
                                                                ) : (
                                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                        <line x1="12" y1="5" x2="12" y2="19" />
                                                                        <line x1="5" y1="12" x2="19" y2="12" />
                                                                    </svg>
                                                                )}
                                                            </span>
                                                            <span className="admin-settings-tag-chip-label">
                                                                {tagTitle}
                                                            </span>
                                                            <span
                                                                role="button"
                                                                tabIndex={0}
                                                                className="admin-settings-tag-chip-del"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleRemoveTag(tag.id);
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                                        e.stopPropagation();
                                                                        handleRemoveTag(tag.id);
                                                                    }
                                                                }}
                                                                title={t('admin.settings.news.removeTag', { name: tagTitle })}
                                                                aria-label={t('admin.settings.news.removeTag', { name: tagTitle })}
                                                            >
                                                                &times;
                                                            </span>
                                                        </button>
                                                    );
                                                })}

                                                {filteredTags.length === 0 && tagSearchTerm && (
                                                    <div className="admin-settings-tag-empty">
                                                        {t('admin.settings.news.noTagsMatch', { term: tagSearchTerm })}
                                                        <button
                                                            type="button"
                                                            className="admin-settings-tag-clear-filter-link"
                                                            onClick={() => setTagSearchTerm('')}
                                                        >
                                                            {t('admin.settings.news.clearSearch')}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Add Custom Tag Bar */}
                                        <form className="admin-settings-add-tag-bar" onSubmit={handleAddTag}>
                                            <div className="admin-settings-add-tag-input-wrap">
                                                <span className="admin-settings-add-tag-hash" aria-hidden="true">
                                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                                        <line x1="7" y1="7" x2="7.01" y2="7" />
                                                    </svg>
                                                </span>
                                                <input
                                                    type="text"
                                                    className="admin-settings-add-tag-input"
                                                    placeholder={t('admin.settings.news.newTagPlaceholder')}
                                                    value={newTagName}
                                                    onChange={(e) => setNewTagName(e.target.value)}
                                                />
                                            </div>
                                            <button type="submit" className="admin-settings-add-tag-btn">
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <line x1="12" y1="5" x2="12" y2="19" />
                                                    <line x1="5" y1="12" x2="19" y2="12" />
                                                </svg>
                                                {t('admin.settings.news.addTagBtn')}
                                            </button>
                                        </form>

                                        {tagError && (
                                            <div className="admin-settings-tag-error">
                                                {tagError}
                                            </div>
                                        )}
                                    </div>

                                    {/* Card 2: Following (authors and publications) */}
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header">
                                            <div className="admin-settings-card-header-left">
                                                <h4 className="admin-settings-card-title">
                                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#7c3aed' }}>
                                                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                                        <circle cx="9" cy="7" r="4" />
                                                        <line x1="19" y1="8" x2="19" y2="14" />
                                                        <line x1="22" y1="11" x2="16" y2="11" />
                                                    </svg>
                                                    {t('admin.settings.news.followingTitle')}
                                                </h4>
                                                <p className="admin-settings-help-text" style={{ margin: '0.25rem 0 0 0' }}>
                                                    {t('admin.settings.news.followingHelp')}
                                                </p>
                                            </div>
                                        </div>

                                        {(settings.news?.following || []).length > 0 ? (
                                            <div className="admin-settings-custom-feeds-list">
                                                {settings.news.following.map((entry) => {
                                                    const isEnabled = entry.enabled !== false;
                                                    const usesFeed = Boolean(entry.feedUrl);
                                                    const detail = usesFeed
                                                        ? entry.feedUrl
                                                        : [entry.type === 'author' ? `"${entry.name}"` : '', entry.domain ? `site:${entry.domain}` : '']
                                                            .filter(Boolean).join(' ');
                                                    return (
                                                        <div key={entry.id} className={`admin-settings-feed-item ${isEnabled ? '' : 'is-muted'}`}>
                                                            <div className="admin-settings-feed-info">
                                                                <div className="admin-settings-feed-name">{entry.name}</div>
                                                                <div className="admin-settings-feed-url">
                                                                    {usesFeed ? t('admin.settings.news.followViaFeed') : t('admin.settings.news.followViaSearch')}
                                                                    {' · '}
                                                                    {detail}
                                                                </div>
                                                            </div>
                                                            <div className="admin-settings-feed-actions">
                                                                <span className="admin-settings-category-badge">
                                                                    {entry.type === 'author' ? t('admin.settings.news.followAuthor') : t('admin.settings.news.followPublication')}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    className="admin-settings-tag-action-btn"
                                                                    onClick={() => handleToggleFollow(entry.id)}
                                                                    aria-pressed={isEnabled}
                                                                >
                                                                    {isEnabled ? t('admin.settings.news.followPause') : t('admin.settings.news.followResume')}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="admin-settings-feed-del-btn"
                                                                    onClick={() => handleRemoveFollow(entry.id)}
                                                                    title={t('admin.settings.news.removeFeed', { name: entry.name })}
                                                                    aria-label={t('admin.settings.news.removeFeed', { name: entry.name })}
                                                                >
                                                                    &times;
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <p className="admin-settings-feed-empty-hint">
                                                {t('admin.settings.news.noFollowing')}
                                            </p>
                                        )}

                                        <form className="admin-settings-add-feed-form" onSubmit={handleAddFollow}>
                                            <div className="admin-settings-add-feed-grid is-following">
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.followType')}
                                                    </label>
                                                    <select
                                                        className="admin-settings-input"
                                                        value={newFollow.type}
                                                        onChange={(e) => setNewFollow({ ...newFollow, type: e.target.value })}
                                                    >
                                                        <option value="author">{t('admin.settings.news.followAuthor')}</option>
                                                        <option value="publication">{t('admin.settings.news.followPublication')}</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.followName')}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="admin-settings-input"
                                                        placeholder={newFollow.type === 'author'
                                                            ? t('admin.settings.news.followAuthorPlaceholder')
                                                            : t('admin.settings.news.followPublicationPlaceholder')}
                                                        value={newFollow.name}
                                                        onChange={(e) => setNewFollow({ ...newFollow, name: e.target.value })}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.followDomain')}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="admin-settings-input"
                                                        placeholder={t('admin.settings.news.followDomainPlaceholder')}
                                                        value={newFollow.domain}
                                                        onChange={(e) => setNewFollow({ ...newFollow, domain: e.target.value })}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.followFeedUrl')}
                                                    </label>
                                                    <input
                                                        type="url"
                                                        className="admin-settings-input"
                                                        placeholder={t('admin.settings.news.feedUrlPlaceholder')}
                                                        value={newFollow.feedUrl}
                                                        onChange={(e) => setNewFollow({ ...newFollow, feedUrl: e.target.value })}
                                                    />
                                                </div>
                                                <div className="admin-settings-add-feed-btn-col">
                                                    <button type="submit" className="admin-settings-btn-secondary">
                                                        + {t('admin.settings.news.followAdd')}
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="admin-settings-help-text">
                                                {t('admin.settings.news.followFormHelp')}
                                            </p>
                                            {followError && (
                                                <p className="admin-settings-feed-error">{followError}</p>
                                            )}
                                        </form>

                                        <div className="admin-settings-field-group admin-settings-following-window">
                                            <label className="admin-settings-label" htmlFor="following-window-days">
                                                {t('admin.settings.news.followingWindow')}
                                            </label>
                                            <input
                                                id="following-window-days"
                                                type="number"
                                                min="1"
                                                max="30"
                                                className="admin-settings-input"
                                                value={settings.news?.followingWindowDays ?? 7}
                                                onChange={(e) => setSettings({
                                                    ...settings,
                                                    news: {
                                                        ...settings.news,
                                                        followingWindowDays: e.target.value === '' ? '' : Math.min(30, Math.max(1, Number(e.target.value))),
                                                    },
                                                })}
                                            />
                                            <p className="admin-settings-help-text">
                                                {t('admin.settings.news.followingWindowHelp')}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Card 3: Custom RSS Feeds */}
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header">
                                            <div className="admin-settings-card-header-left">
                                                <h4 className="admin-settings-card-title">
                                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#f59e0b' }}>
                                                        <path d="M4 11a9 9 0 0 1 9 9" />
                                                        <path d="M4 4a16 16 0 0 1 16 16" />
                                                        <circle cx="5" cy="19" r="1" />
                                                    </svg>
                                                    {t('admin.settings.news.customFeedsTitle')}
                                                </h4>
                                                <p className="admin-settings-help-text" style={{ margin: '0.25rem 0 0 0' }}>
                                                    {t('admin.settings.news.customFeedsHelp')}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Existing Custom Feeds List */}
                                        {(settings.news?.customFeeds || []).length > 0 ? (
                                            <div className="admin-settings-custom-feeds-list">
                                                {settings.news.customFeeds.map((feed) => (
                                                    <div key={feed.id} className="admin-settings-feed-item">
                                                        <div className="admin-settings-feed-info">
                                                            <div className="admin-settings-feed-name">{feed.name}</div>
                                                            <div className="admin-settings-feed-url">{feed.url}</div>
                                                        </div>
                                                        <div className="admin-settings-feed-actions">
                                                            <span className="admin-settings-category-badge">{feed.badge}</span>
                                                            <button
                                                                type="button"
                                                                className="admin-settings-feed-del-btn"
                                                                onClick={() => handleRemoveCustomFeed(feed.id)}
                                                                title={t('admin.settings.news.removeFeed', { name: feed.name })}
                                                            >
                                                                &times;
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="admin-settings-feed-empty-hint">
                                                {t('admin.settings.news.noCustomFeeds')}
                                            </p>
                                        )}

                                        {/* Add New Custom Feed Form */}
                                        <form className="admin-settings-add-feed-form" onSubmit={handleAddCustomFeed}>
                                            <div className="admin-settings-add-feed-grid">
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.feedName')}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="admin-settings-input"
                                                        placeholder={t('admin.settings.news.feedNamePlaceholder')}
                                                        value={newFeed.name}
                                                        onChange={(e) => setNewFeed({ ...newFeed, name: e.target.value })}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.feedUrl')}
                                                    </label>
                                                    <input
                                                        type="url"
                                                        className="admin-settings-input"
                                                        placeholder={t('admin.settings.news.feedUrlPlaceholder')}
                                                        value={newFeed.url}
                                                        onChange={(e) => setNewFeed({ ...newFeed, url: e.target.value })}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="admin-settings-label">
                                                        {t('admin.settings.news.feedBadge')}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="admin-settings-input"
                                                        placeholder={t('admin.settings.news.feedBadgePlaceholder')}
                                                        value={newFeed.badge}
                                                        onChange={(e) => setNewFeed({ ...newFeed, badge: e.target.value })}
                                                    />
                                                </div>
                                                <div className="admin-settings-add-feed-btn-col">
                                                    <button type="submit" className="admin-settings-btn-secondary">
                                                        + {t('admin.settings.news.addFeed')}
                                                    </button>
                                                </div>
                                            </div>
                                            {customFeedError && (
                                                <p className="admin-settings-feed-error">{customFeedError}</p>
                                            )}
                                        </form>
                                    </div>
                                </div>
                                );
                            })()}

                            {/* TAB 3: WEATHER */}
                            {activeTab === 'weather' && (
                                <div className="admin-settings-section">
                                    {/* Card 1: Location & Verification */}
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header">
                                            <h4 className="admin-settings-card-title">
                                                {t('admin.settings.weather.locationLabel')}
                                            </h4>
                                            {settings.weather?.defaultLocation && (
                                                <span className="admin-settings-field-tag">
                                                    {settings.weather.defaultLocation}
                                                </span>
                                            )}
                                        </div>
                                        <p className="admin-settings-help-text" style={{ marginTop: 0, marginBottom: '0.65rem' }}>
                                            {t('admin.settings.weather.locationHelp')}
                                        </p>

                                        <div className="admin-settings-input-action-row">
                                            <input
                                                type="text"
                                                className="admin-settings-input"
                                                placeholder={t('admin.settings.weather.locationPlaceholder')}
                                                value={settings.weather?.defaultLocation || ''}
                                                onChange={(e) => {
                                                    setSettings({
                                                        ...settings,
                                                        weather: { ...settings.weather, defaultLocation: e.target.value },
                                                    });
                                                    if (locationTestResult) setLocationTestResult(null);
                                                }}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleVerifyLocation();
                                                    }
                                                }}
                                            />
                                            <button
                                                type="button"
                                                className="admin-settings-btn-secondary"
                                                onClick={() => handleVerifyLocation()}
                                                disabled={verifyingLocation || !settings.weather?.defaultLocation?.trim()}
                                            >
                                                {verifyingLocation ? t('admin.settings.weather.verifying') : t('admin.settings.weather.verifyBtn')}
                                            </button>
                                        </div>

                                        {/* Standard Test Result Indicator (Success or Error Message) */}
                                        {locationTestResult && (
                                            <div
                                                className={`admin-settings-test-pill ${locationTestResult.success ? 'is-success' : 'is-error'}`}
                                                style={{ marginTop: '0.65rem' }}
                                            >
                                                {locationTestResult.success ? (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                                                        <span>{t('admin.settings.weather.locationVerified')}: {locationTestResult.location}</span>
                                                    </span>
                                                ) : (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                                        <span>{locationTestResult.error || t('admin.settings.weather.locationNotFound')}</span>
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Card 2: Temperature Unit Compact Toggle */}
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header" style={{ marginBottom: 0, alignItems: 'center' }}>
                                            <div className="admin-settings-card-header-left">
                                                <h4 className="admin-settings-card-title">
                                                    {t('admin.settings.weather.unitLabel')}
                                                </h4>
                                                <p className="admin-settings-help-text" style={{ margin: '0.2rem 0 0 0' }}>
                                                    {t('admin.settings.weather.unitHelp')}
                                                </p>
                                            </div>
                                            <div className="admin-settings-unit-toggle-compact" role="radiogroup" aria-label={t('admin.settings.weather.unitAria')}>
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={settings.weather?.defaultUnit !== 'C'}
                                                    className={`admin-settings-unit-toggle-compact-btn ${settings.weather?.defaultUnit !== 'C' ? 'active' : ''}`}
                                                    onClick={() =>
                                                        setSettings({
                                                            ...settings,
                                                            weather: { ...settings.weather, defaultUnit: 'F' },
                                                        })
                                                    }
                                                    title={t('admin.settings.weather.fahrenheit')}
                                                >
                                                    °F
                                                </button>
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={settings.weather?.defaultUnit === 'C'}
                                                    className={`admin-settings-unit-toggle-compact-btn ${settings.weather?.defaultUnit === 'C' ? 'active' : ''}`}
                                                    onClick={() =>
                                                        setSettings({
                                                            ...settings,
                                                            weather: { ...settings.weather, defaultUnit: 'C' },
                                                        })
                                                    }
                                                    title={t('admin.settings.weather.celsius')}
                                                >
                                                    °C
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Card 3: GPS Coordinates */}
                                    <div className="admin-settings-card">
                                        <div className="admin-settings-card-header">
                                            <div className="admin-settings-card-header-left">
                                                <h4 className="admin-settings-card-title">
                                                    {t('admin.settings.weather.coordsLabel')}
                                                    <span className="admin-settings-field-tag">
                                                        {t('admin.settings.weather.optional')}
                                                    </span>
                                                </h4>
                                                <p className="admin-settings-help-text" style={{ margin: '0.25rem 0 0 0' }}>
                                                    {t('admin.settings.weather.coordsHelp')}
                                                </p>
                                            </div>
                                            <div className="admin-settings-card-header-actions">
                                                {(settings.weather?.latitude != null || settings.weather?.longitude != null) && (
                                                    <button
                                                        type="button"
                                                        className="admin-settings-btn-link-danger"
                                                        onClick={handleClearCoordinates}
                                                        title={t('admin.settings.weather.clearCoordsTitle')}
                                                    >
                                                        {t('admin.settings.weather.clearCoords')}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className="admin-settings-btn-detect"
                                                    onClick={handleDetectGps}
                                                    disabled={detectingGps}
                                                    title={t('admin.settings.weather.detectGpsTitle')}
                                                >
                                                    {detectingGps ? (
                                                        <>
                                                            <span className="admin-settings-spinner-sm" />
                                                            <span>{t('admin.settings.weather.detecting')}</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <svg
                                                                viewBox="0 0 24 24"
                                                                width="14"
                                                                height="14"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                strokeWidth="2"
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                aria-hidden="true"
                                                            >
                                                                <circle cx="12" cy="12" r="3" />
                                                                <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
                                                            </svg>
                                                            <span>{t('admin.settings.weather.detectGps')}</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="admin-settings-coords-grid">
                                            <div className="admin-settings-coord-group">
                                                <label className="admin-settings-coord-label">
                                                    <span>{t('admin.settings.weather.lat')}</span>
                                                    <span className="admin-settings-coord-hint">{t('admin.settings.weather.latHint')}</span>
                                                </label>
                                                <div className="admin-settings-input-wrapper">
                                                    <input
                                                        type="number"
                                                        step="0.0001"
                                                        className="admin-settings-input"
                                                        placeholder="42.4406"
                                                        value={settings.weather?.latitude ?? ''}
                                                        onChange={(e) =>
                                                            setSettings({
                                                                ...settings,
                                                                weather: {
                                                                    ...settings.weather,
                                                                    latitude: e.target.value === '' ? null : parseFloat(e.target.value),
                                                                },
                                                            })
                                                        }
                                                    />
                                                    <span className="admin-settings-input-suffix">°N/S</span>
                                                </div>
                                            </div>
                                            <div className="admin-settings-coord-group">
                                                <label className="admin-settings-coord-label">
                                                    <span>{t('admin.settings.weather.lon')}</span>
                                                    <span className="admin-settings-coord-hint">{t('admin.settings.weather.lonHint')}</span>
                                                </label>
                                                <div className="admin-settings-input-wrapper">
                                                    <input
                                                        type="number"
                                                        step="0.0001"
                                                        className="admin-settings-input"
                                                        placeholder="-76.4966"
                                                        value={settings.weather?.longitude ?? ''}
                                                        onChange={(e) =>
                                                            setSettings({
                                                                ...settings,
                                                                weather: {
                                                                    ...settings.weather,
                                                                    longitude: e.target.value === '' ? null : parseFloat(e.target.value),
                                                                },
                                                            })
                                                        }
                                                    />
                                                    <span className="admin-settings-input-suffix">°E/W</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Status row explaining active coordinate mode */}
                                        {(settings.weather?.latitude != null && settings.weather?.longitude != null) ? (
                                            <div className="admin-settings-coords-status is-active">
                                                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="20 6 9 17 4 12" />
                                                </svg>
                                                <span>
                                                    {t('admin.settings.weather.coordsActive')}: {settings.weather.latitude}°, {settings.weather.longitude}°
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="admin-settings-coords-status">
                                                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10" />
                                                    <line x1="12" y1="16" x2="12" y2="12" />
                                                    <line x1="12" y1="8" x2="12.01" y2="8" />
                                                </svg>
                                                <span>
                                                    {t('admin.settings.weather.coordsInactive')}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </>
                    ) : null}
                </div>

                {/* Modal Footer */}
                <footer className="admin-settings-modal-footer" style={{ justifyContent: 'flex-end' }}>
                    <div style={{ display: 'flex', gap: '0.65rem' }}>
                        <button
                            type="button"
                            className="admin-settings-btn-secondary"
                            onClick={onClose}
                            disabled={saving}
                        >
                            {t('admin.settings.close')}
                        </button>
                        {activeTab !== 'data' && (
                            <button
                                type="button"
                                className="admin-settings-btn-primary"
                                onClick={handleSave}
                                disabled={saving || loading}
                            >
                                {saving ? t('admin.settings.saving') : t('admin.settings.save')}
                            </button>
                        )}
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default DashboardSettingsModal;
