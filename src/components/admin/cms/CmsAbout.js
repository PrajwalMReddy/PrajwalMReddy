import React, { useEffect, useMemo, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { tStatic } from '../../../locales';
import CmsImageUploader from './CmsImageUploader';
import { confirmAction, showAlert } from '../../../utils/adminDialog';

// Empty form shape: every string comes from the CMS, none are hardcoded here.
const DEFAULT_ABOUT_DATA = {
    heading: { en: '', kn: '' },
    homeHeading: { en: '', kn: '' },
    intro: { en: '', kn: '' },
    subheading: { en: '', kn: '' },
    notice: { en: '', kn: '' },
    photo: '',
    location: { en: '', kn: '' },
    timeZone: '',
    links: [],
};

const TEXT_FIELDS = ['heading', 'homeHeading', 'intro', 'subheading', 'notice', 'location'];

/** The saved content with every field present, so older content gets the newer fields blank. */
const toForm = (data) => ({
    ...DEFAULT_ABOUT_DATA,
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, { en: data[field]?.en ?? '', kn: data[field]?.kn ?? '' }])),
    photo: data.photo || '',
    timeZone: data.timeZone || '',
    links: Array.isArray(data.links) ? data.links : [],
});

const TIME_ZONES = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];

const DEFAULT_LINK = {
    id: '',
    label: { en: '', kn: '' },
    text: { en: '', kn: '' },
    url: '',
    isLink: true,
    isInternal: false,
    showOnHome: true,
};

const CmsAbout = ({ data, onSave, saving }) => {
    const { t, language, formatNumber } = useContent();

    const hasData = data && (data.heading || data.links);
    const [formState, setFormState] = useState(() => (hasData ? toForm(data) : DEFAULT_ABOUT_DATA));

    const [langTab, setLangTab] = useState(language);

    // Sync tab when global language changes
    useEffect(() => {
        if (language) {
            setLangTab(language);
        }
    }, [language]);

    // Links state
    const [searchLinks, setSearchLinks] = useState('');
    const [filterHome, setFilterHome] = useState('all'); // 'all' | 'home' | 'about-only'
    const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
    const [editingLinkIdx, setEditingLinkIdx] = useState(null);
    const [linkState, setLinkState] = useState(DEFAULT_LINK);
    const [linkModalLang, setLinkModalLang] = useState(language);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsLinkModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        if (hasData) setFormState(toForm(data));
    }, [data]);

    const getLocalized = (obj, fallback = '') => {
        if (!obj) return fallback;
        if (typeof obj === 'string') return obj;
        const current = langTab || language;
        const alt = current === 'kn' ? 'en' : 'kn';
        return obj[current] || obj[alt] || Object.values(obj).find((v) => typeof v === 'string' && v.trim() !== '') || fallback;
    };

    const handleTextChange = (field, lang, value) => {
        setFormState((prev) => ({
            ...prev,
            [field]: {
                ...prev[field],
                [lang]: value,
            },
        }));
    };

    const handleSaveHeadings = async (e) => {
        if (e) e.preventDefault();
        await onSave(formState, t('admin.messages.saveSuccess'));
    };

    // --- Links Handlers ---
    const filteredLinks = useMemo(() => {
        return formState.links.filter((link) => {
            const labelEn = typeof link.label === 'object' ? link.label.en || '' : link.label || '';
            const labelKn = typeof link.label === 'object' ? link.label.kn || '' : '';
            const textEn = typeof link.text === 'object' ? link.text.en || '' : link.text || '';
            const textKn = typeof link.text === 'object' ? link.text.kn || '' : '';
            const url = link.url || '';

            const matchesSearch =
                !searchLinks ||
                labelEn.toLowerCase().includes(searchLinks.toLowerCase()) ||
                labelKn.toLowerCase().includes(searchLinks.toLowerCase()) ||
                textEn.toLowerCase().includes(searchLinks.toLowerCase()) ||
                textKn.toLowerCase().includes(searchLinks.toLowerCase()) ||
                url.toLowerCase().includes(searchLinks.toLowerCase());

            const matchesHome =
                filterHome === 'all' ||
                (filterHome === 'home' && link.showOnHome) ||
                (filterHome === 'about-only' && !link.showOnHome);

            return matchesSearch && matchesHome;
        });
    }, [formState.links, searchLinks, filterHome]);

    const homeCount = useMemo(() => formState.links.filter((l) => l.showOnHome).length, [formState.links]);

    const handleToggleShowOnHome = async (idx, e) => {
        if (e) e.stopPropagation();
        const updated = formState.links.map((link, i) => {
            if (i === idx) return { ...link, showOnHome: !link.showOnHome };
            return link;
        });

        const newAbout = { ...formState, links: updated };
        setFormState(newAbout);
        await onSave(newAbout, t('admin.cmsToast.homeDisplayUpdated'));
    };

    const handleMoveLink = async (idx, direction) => {
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= formState.links.length) return;

        const updated = [...formState.links];
        const [moved] = updated.splice(idx, 1);
        updated.splice(targetIdx, 0, moved);

        const newAbout = { ...formState, links: updated };
        setFormState(newAbout);
        await onSave(newAbout, t('admin.cmsToast.reordered'));
    };

    const handleDeleteLink = async (idx) => {
        const link = formState.links[idx];
        const label = getLocalized(link.label, getLocalized(link.text, ''));
        if (!(await confirmAction(t('admin.messages.confirmDelete'), { itemName: label }))) return;

        const updated = formState.links.filter((_, i) => i !== idx);
        const newAbout = { ...formState, links: updated };
        setFormState(newAbout);
        await onSave(newAbout, t('admin.cmsToast.deleted', { name: label }));
    };

    const handleOpenAddLink = () => {
        setEditingLinkIdx(null);
        setLinkState({
            id: `link-${Date.now()}`,
            label: { en: '', kn: '' },
            text: { en: '', kn: '' },
            url: '',
            isLink: true,
            isInternal: false,
            showOnHome: true,
        });
        setLinkModalLang(langTab || language || 'kn');
        setIsLinkModalOpen(true);
    };

    const handleOpenEditLink = (link, idx) => {
        setEditingLinkIdx(idx);
        setLinkState({
            id: link.id || `link-${idx}`,
            label: {
                en: typeof link.label === 'object' ? (link.label.en ?? '') : (link.label ?? ''),
                kn: typeof link.label === 'object' ? (link.label.kn ?? '') : '',
            },
            text: {
                en: typeof link.text === 'object' ? (link.text.en ?? '') : (link.text ?? ''),
                kn: typeof link.text === 'object' ? (link.text.kn ?? '') : '',
            },
            url: link.url || '',
            isLink: link.isLink !== false && Boolean(link.url),
            isInternal: Boolean(link.isInternal),
            showOnHome: link.showOnHome !== false,
        });
        setLinkModalLang(langTab || language || 'kn');
        setIsLinkModalOpen(true);
    };

    const handleSaveLinkModal = async (e) => {
        e.preventDefault();
        const hasLabel = Boolean(linkState.label.en.trim() || linkState.label.kn.trim());
        const hasText = Boolean(linkState.text.en.trim() || linkState.text.kn.trim());
        if (!hasLabel && !hasText) {
            showAlert(t('admin.cmsToast.linkTextRequired'));
            return;
        }

        const cleanLink = {
            id: linkState.id || `link-${Date.now()}`,
            label: {
                en: (linkState.label.en || linkState.label.kn || '').trim(),
                kn: (linkState.label.kn || linkState.label.en || '').trim(),
            },
            text: {
                en: (linkState.text.en || linkState.text.kn || '').trim(),
                kn: (linkState.text.kn || linkState.text.en || '').trim(),
            },
            url: linkState.url.trim(),
            isLink: Boolean(linkState.isLink && linkState.url.trim()),
            isInternal: Boolean(linkState.isInternal),
            showOnHome: Boolean(linkState.showOnHome),
        };

        let updated;
        if (editingLinkIdx !== null) {
            updated = formState.links.map((l, idx) => (idx === editingLinkIdx ? cleanLink : l));
        } else {
            updated = [...formState.links, cleanLink];
        }

        const newAbout = { ...formState, links: updated };
        setFormState(newAbout);
        setIsLinkModalOpen(false);
        await onSave(newAbout, editingLinkIdx !== null ? t('admin.cmsToast.linkUpdated') : t('admin.cmsToast.linkAdded'));
    };

    return (
        <div className="cms-container">
            {/* Action Bar */}
            <div className="cms-action-bar">
                <div className="cms-action-bar-left">
                    <div className="cms-lang-pills">
                        <button
                            type="button"
                            className={`cms-lang-pill-btn ${langTab === 'en' ? 'active' : ''}`}
                            onClick={() => setLangTab('en')}
                        >
                            {t('admin.labels.english')}
                        </button>
                        <button
                            type="button"
                            className={`cms-lang-pill-btn ${langTab === 'kn' ? 'active' : ''}`}
                            onClick={() => setLangTab('kn')}
                        >
                            {t('admin.labels.kannada')}
                        </button>
                    </div>
                </div>

                <div className="cms-action-bar-right">
                    <button
                        type="button"
                        className="cms-btn cms-btn-primary"
                        onClick={handleSaveHeadings}
                        disabled={saving}
                    >
                        {saving ? t('admin.actions.saving') : t('admin.actions.save')}
                    </button>
                </div>
            </div>

            {/* The cards and their fields follow the order of the About page (src/components/About.js) */}
            <div className="cms-form-card">
                <div className="cms-form-card-header">
                    <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>
                        {t('admin.about.introTitle')} ({langTab === 'en' ? t('admin.labels.english') : t('admin.labels.kannada')})
                    </h3>
                    <p className="cms-form-card-sub">{t('admin.about.introDesc')}</p>
                </div>

                <div className="cms-form-group" style={{ marginBottom: '0.85rem' }}>
                    <label className="cms-form-label" htmlFor="cms-about-heading">{t('admin.about.titleLabel')}</label>
                    <input
                        id="cms-about-heading"
                        type="text"
                        className="cms-input"
                        value={formState.heading[langTab] || ''}
                        onChange={(e) => handleTextChange('heading', langTab, e.target.value)}
                        placeholder={tStatic('admin.examples.aboutHeading', langTab)}
                    />
                </div>

                <div className="cms-form-row" style={{ marginBottom: '0.85rem' }}>
                    <div className="cms-form-group">
                        <label className="cms-form-label" htmlFor="cms-about-location">{t('admin.about.locationLabel')}</label>
                        <input
                            id="cms-about-location"
                            type="text"
                            className="cms-input"
                            value={formState.location[langTab] || ''}
                            onChange={(e) => handleTextChange('location', langTab, e.target.value)}
                        />
                    </div>
                    <div className="cms-form-group">
                        <label className="cms-form-label" htmlFor="cms-about-zone">{t('admin.about.timeZoneLabel')}</label>
                        <select
                            id="cms-about-zone"
                            className="cms-input"
                            value={formState.timeZone}
                            onChange={(e) => setFormState((prev) => ({ ...prev, timeZone: e.target.value }))}
                        >
                            <option value="">{t('admin.about.timeZoneNone')}</option>
                            {formState.timeZone && !TIME_ZONES.includes(formState.timeZone) && (
                                <option value={formState.timeZone}>{formState.timeZone}</option>
                            )}
                            {TIME_ZONES.map((zone) => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}
                        </select>
                    </div>
                </div>

                <CmsImageUploader
                    folder="img"
                    label={t('admin.about.photoLabel')}
                    value={formState.photo}
                    onChange={(photo) => setFormState((prev) => ({ ...prev, photo }))}
                />

                <div className="cms-form-group" style={{ marginTop: '0.85rem' }}>
                    <label className="cms-form-label" htmlFor="cms-about-intro">{t('admin.about.introLabel')}</label>
                    <textarea
                        id="cms-about-intro"
                        className="cms-textarea"
                        rows={5}
                        value={formState.intro[langTab] || ''}
                        onChange={(e) => handleTextChange('intro', langTab, e.target.value)}
                        placeholder={t('admin.about.introPlaceholder')}
                    />
                </div>
            </div>

            <div className="cms-form-card">
                <div className="cms-form-card-header">
                    <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>
                        {t('admin.about.contactTitle')} ({langTab === 'en' ? t('admin.labels.english') : t('admin.labels.kannada')})
                    </h3>
                    <p className="cms-form-card-sub">{t('admin.about.contactDesc')}</p>
                </div>

                <div className="cms-form-row" style={{ marginBottom: '0.85rem' }}>
                    <div className="cms-form-group">
                        <label className="cms-form-label" htmlFor="cms-about-subheading">{t('admin.about.subheadingLabel')}</label>
                        <input
                            id="cms-about-subheading"
                            type="text"
                            className="cms-input"
                            value={formState.subheading[langTab] || ''}
                            onChange={(e) => handleTextChange('subheading', langTab, e.target.value)}
                            placeholder={tStatic('admin.examples.findMeHere', langTab)}
                        />
                    </div>
                    <div className="cms-form-group">
                        <label className="cms-form-label" htmlFor="cms-about-home-heading">{t('admin.about.homeHeadingLabel')}</label>
                        <input
                            id="cms-about-home-heading"
                            type="text"
                            className="cms-input"
                            value={formState.homeHeading[langTab] || ''}
                            onChange={(e) => handleTextChange('homeHeading', langTab, e.target.value)}
                            placeholder={tStatic('admin.examples.contactHeading', langTab)}
                        />
                    </div>
                </div>

                <div className="cms-form-group">
                    <label className="cms-form-label" htmlFor="cms-about-notice">{t('admin.about.noticeLabel')}</label>
                    <input
                        id="cms-about-notice"
                        type="text"
                        className="cms-input"
                        value={formState.notice[langTab] || ''}
                        onChange={(e) => handleTextChange('notice', langTab, e.target.value)}
                        placeholder={tStatic('admin.examples.notice', langTab)}
                    />
                </div>
            </div>

            {/* The links under the invitation */}
            <div className="cms-form-card" style={{ marginBottom: 0 }}>
                <div className="cms-form-card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                        <h3 className="cms-form-heading" style={{ fontSize: '1.05rem', margin: 0 }}>
                            {t('admin.about.linksHeading')} ({formatNumber(formState.links.length)})
                        </h3>
                        <p className="cms-form-card-sub">
                            {t('admin.about.linksDesc')}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="cms-btn cms-btn-primary"
                        onClick={handleOpenAddLink}
                    >
                        {t('admin.actions.addLink')}
                    </button>
                </div>

                {/* Filters */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                    <div className="cms-search-wrap" style={{ maxWidth: '300px' }}>
                        <span className="cms-search-icon">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                        </span>
                        <input
                            type="text"
                            placeholder={t('admin.placeholders.searchLinks')}
                            value={searchLinks}
                            onChange={(e) => setSearchLinks(e.target.value)}
                            className="cms-search-input"
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <button
                            type="button"
                            className={`cms-filter-pill ${filterHome === 'home' ? 'active' : ''}`}
                            onClick={() => setFilterHome((prev) => (prev === 'home' ? 'all' : 'home'))}
                            title={t('admin.ui.cmsAbout.filterItemsDisplayedOnHomePage')}
                        >
                            ★ {t('admin.about.showOnHome')} ({formatNumber(homeCount)})
                        </button>

                        <button
                            type="button"
                            className={`cms-filter-pill ${filterHome === 'about-only' ? 'active' : ''}`}
                            onClick={() => setFilterHome((prev) => (prev === 'about-only' ? 'all' : 'about-only'))}
                            title={t('admin.ui.cmsAbout.filterItemsShownOnAboutPage')}
                        >
                            {t('admin.ui.cmsAbout.aboutOnly')} ({formatNumber(formState.links.length - homeCount)})
                        </button>

                        <span className="cms-meta-summary">
                            {formatNumber(filteredLinks.length)} {t('admin.messages.of')} {formatNumber(formState.links.length)}
                        </span>
                    </div>
                </div>

                {filteredLinks.length === 0 ? (
                    <div className="cms-empty-state">
                        <p className="cms-empty-title">{t('admin.messages.noLinks')}</p>
                        <p className="cms-empty-text">{t('admin.messages.adjustSearch')}</p>
                    </div>
                ) : (
                    <div className="cms-list">
                        {filteredLinks.map((link) => {
                            const originalIdx = formState.links.indexOf(link);
                            const labelText = getLocalized(link.label, '');
                            const textVal = getLocalized(link.text, '');

                            return (
                                <div key={link.id || originalIdx} className={`cms-item-row ${link.showOnHome ? 'featured' : ''}`}>
                                    <div className="cms-item-main">
                                        <div className="cms-item-content">
                                            <div className="cms-item-header">
                                                <h4 className="cms-item-title">
                                                    {labelText} {textVal}
                                                </h4>
                                                {link.url && (
                                                    <a
                                                        href={link.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="cms-item-link"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        {link.url} ↗
                                                    </a>
                                                )}
                                                {link.isInternal && (
                                                    <span className="cms-tag cms-tag-section">{t('admin.ui.cmsAbout.internalRoute')}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="cms-item-actions">
                                        <button
                                            type="button"
                                            className={`cms-star-btn ${link.showOnHome ? 'active' : ''}`}
                                            onClick={(e) => handleToggleShowOnHome(originalIdx, e)}
                                            title={link.showOnHome ? t('admin.cmsToast.hideFromHomeHint') : t('admin.cmsToast.showOnHomeHint')}
                                        >
                                            ★ {link.showOnHome ? t('admin.cmsToast.onHome') : t('admin.ui.cmsAbout.aboutOnly')}
                                        </button>

                                        <button
                                            type="button"
                                            className="cms-btn-icon"
                                            onClick={() => handleMoveLink(originalIdx, -1)}
                                            disabled={originalIdx === 0}
                                            title={t('admin.actions.moveUp')}
                                        >
                                            ▲
                                        </button>
                                        <button
                                            type="button"
                                            className="cms-btn-icon"
                                            onClick={() => handleMoveLink(originalIdx, 1)}
                                            disabled={originalIdx === formState.links.length - 1}
                                            title={t('admin.actions.moveDown')}
                                        >
                                            ▼
                                        </button>
                                        <button
                                            type="button"
                                            className="cms-btn cms-btn-sm cms-btn-secondary"
                                            onClick={() => handleOpenEditLink(link, originalIdx)}
                                        >
                                            {t('admin.actions.edit')}
                                        </button>
                                        <button
                                            type="button"
                                            className="cms-btn cms-btn-sm cms-btn-danger"
                                            onClick={() => handleDeleteLink(originalIdx)}
                                        >
                                            {t('admin.actions.delete')}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal: Add / Edit Contact Link */}
            {isLinkModalOpen && (
                <div className="cms-modal-backdrop" onClick={() => setIsLinkModalOpen(false)}>
                    <div className="cms-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
                        <div className="cms-modal-header">
                            <h3 className="cms-modal-title">{editingLinkIdx !== null ? t('admin.modals.editLink') : t('admin.modals.newLink')}</h3>
                            <button type="button" className="cms-modal-close-btn" onClick={() => setIsLinkModalOpen(false)}>
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveLinkModal}>
                            <div className="cms-modal-body">
                                <div className="cms-lang-pills" style={{ marginBottom: '1.25rem' }}>
                                    <button
                                        type="button"
                                        className={`cms-lang-pill-btn ${linkModalLang === 'en' ? 'active' : ''}`}
                                        onClick={() => setLinkModalLang('en')}
                                    >
                                        {t('admin.labels.english')}
                                    </button>
                                    <button
                                        type="button"
                                        className={`cms-lang-pill-btn ${linkModalLang === 'kn' ? 'active' : ''}`}
                                        onClick={() => setLinkModalLang('kn')}
                                    >
                                        {t('admin.labels.kannada')}
                                    </button>
                                </div>

                                {linkModalLang === 'en' ? (
                                    <>
                                        <div className="cms-form-group" style={{ marginBottom: '0.75rem' }}>
                                            <label className="cms-form-label">{t('admin.labels.label')} ({t('admin.labels.english')})</label>
                                            <input
                                                type="text"
                                                className="cms-input"
                                                value={linkState.label.en}
                                                onChange={(e) => setLinkState((prev) => ({ ...prev, label: { ...prev.label, en: e.target.value } }))}
                                                placeholder={t('admin.ui.cmsAbout.examplePlaceholder1')}
                                            />
                                        </div>
                                        <div className="cms-form-group" style={{ marginBottom: '0.75rem' }}>
                                            <label className="cms-form-label">{t('admin.labels.displayText')} ({t('admin.labels.english')})</label>
                                            <input
                                                type="text"
                                                className="cms-input"
                                                value={linkState.text.en}
                                                onChange={(e) => setLinkState((prev) => ({ ...prev, text: { ...prev.text, en: e.target.value } }))}
                                                placeholder={t('admin.ui.cmsAbout.linkTextPlaceholderEn')}
                                            />
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="cms-form-group" style={{ marginBottom: '0.75rem' }}>
                                            <label className="cms-form-label">{t('admin.labels.label')} ({t('admin.labels.kannada')})</label>
                                            <input
                                                type="text"
                                                className="cms-input"
                                                value={linkState.label.kn}
                                                onChange={(e) => setLinkState((prev) => ({ ...prev, label: { ...prev.label, kn: e.target.value } }))}
                                                placeholder={t('admin.ui.cmsAbout.examplePlaceholder2')}
                                            />
                                        </div>
                                        <div className="cms-form-group" style={{ marginBottom: '0.75rem' }}>
                                            <label className="cms-form-label">{t('admin.labels.displayText')} ({t('admin.labels.kannada')})</label>
                                            <input
                                                type="text"
                                                className="cms-input"
                                                value={linkState.text.kn}
                                                onChange={(e) => setLinkState((prev) => ({ ...prev, text: { ...prev.text, kn: e.target.value } }))}
                                                placeholder={t('admin.ui.cmsAbout.linkTextPlaceholderKn')}
                                            />
                                        </div>
                                    </>
                                )}

                                <div className="cms-form-group" style={{ marginBottom: '0.75rem' }}>
                                    <label className="cms-form-label">{t('admin.labels.url')}</label>
                                    <input
                                        type="text"
                                        className="cms-input"
                                        value={linkState.url}
                                        onChange={(e) => setLinkState((prev) => ({ ...prev, url: e.target.value }))}
                                        placeholder={t('admin.ui.cmsAbout.linkUrlPlaceholder')}
                                    />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--ui-border)' }}>
                                    <label className="cms-checkbox-label">
                                        <input
                                            type="checkbox"
                                            className="cms-checkbox"
                                            checked={linkState.showOnHome}
                                            onChange={(e) => setLinkState((prev) => ({ ...prev, showOnHome: e.target.checked }))}
                                        />
                                        <span>{t('admin.about.displayOnHomeToggle')}</span>
                                    </label>

                                    <div style={{ display: 'flex', gap: '1.25rem', marginTop: '0.15rem' }}>
                                        <label className="cms-checkbox-label">
                                            <input
                                                type="checkbox"
                                                className="cms-checkbox"
                                                checked={linkState.isLink}
                                                onChange={(e) => setLinkState((prev) => ({ ...prev, isLink: e.target.checked }))}
                                            />
                                            <span>{t('admin.ui.cmsAbout.clickableLink')}</span>
                                        </label>

                                        <label className="cms-checkbox-label">
                                            <input
                                                type="checkbox"
                                                className="cms-checkbox"
                                                checked={linkState.isInternal}
                                                onChange={(e) => setLinkState((prev) => ({ ...prev, isInternal: e.target.checked }))}
                                            />
                                            <span>{t('admin.ui.cmsAbout.internalRouterLinkBlog')}</span>
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="cms-modal-footer">
                                <button type="button" className="cms-btn cms-btn-secondary" onClick={() => setIsLinkModalOpen(false)}>
                                    {t('admin.actions.cancel')}
                                </button>
                                <button type="submit" className="cms-btn cms-btn-primary">
                                    {editingLinkIdx !== null ? t('admin.actions.save') : t('admin.actions.addLink')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CmsAbout;
