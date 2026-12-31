import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { confirmAction, showAlert } from '../../../utils/adminDialog';

const EMPTY_TITLE = { en: '', kn: '' };

/** An ID for a new section, from its English title. Items refer to their section by it, so it never changes. */
const makeSectionId = (title, sections) => {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
    let id = base;
    for (let n = 2; sections.some((s) => s.id === id); n++) id = `${base}-${n}`;
    return id;
};

const CmsSectionsModal = ({
    isOpen,
    onClose,
    title,
    sections = [],
    items = [],
    onSaveSections,
}) => {
    const { t, language, formatNumber } = useContent();
    const itemLabel = t('admin.messages.items');
    const [activeLangTab, setActiveLangTab] = useState(language || 'kn');
    const [newTitle, setNewTitle] = useState(EMPTY_TITLE);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setActiveLangTab(language || 'kn');
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose, language]);

    const getLocalized = (obj, fallback = '') => {
        if (!obj) return fallback;
        if (typeof obj === 'string') return obj;
        const current = activeLangTab || language;
        const alt = current === 'kn' ? 'en' : 'kn';
        return obj[current] || obj[alt] || Object.values(obj).find((v) => typeof v === 'string' && v.trim() !== '') || fallback;
    };

    if (!isOpen) return null;

    const handleAddSection = (e) => {
        e.preventDefault();
        setError('');

        const en = newTitle.en.trim() || newTitle.kn.trim();
        const kn = newTitle.kn.trim() || en;
        if (!en) {
            setError(t('admin.messages.sectionTitleRequired'));
            return;
        }

        const section = { id: makeSectionId(en, sections), title: { en, kn } };
        onSaveSections([...sections, section], t('admin.messages.addedSection').replace('{title}', getLocalized(section.title)));
        setNewTitle(EMPTY_TITLE);
    };

    const handleDeleteSection = async ({ id: sectionId, title: sectionTitle }) => {
        const name = getLocalized(sectionTitle, sectionId);
        const count = items.filter((item) => item.section === sectionId).length;
        if (count > 0) {
            showAlert(t('admin.messages.cannotDeleteSectionWithItems').replace('{count}', formatNumber(count)).replace('{itemLabel}', itemLabel));
            return;
        }

        if (!(await confirmAction(t('admin.messages.confirmDelete'), { itemName: name }))) return;

        const updated = sections.filter((s) => s.id !== sectionId);
        onSaveSections(updated, t('admin.messages.deletedSection').replace('{title}', name));
    };

    return (
        <div className="cms-modal-backdrop" onClick={onClose}>
            <div className="cms-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="cms-modal-header">
                    <h3 className="cms-modal-title">{title || t('admin.modals.manageSections')}</h3>
                    <button
                        type="button"
                        className="cms-modal-close-btn"
                        onClick={onClose}
                        aria-label={t('admin.actions.close')}
                    >
                        ✕
                    </button>
                </div>

                <div className="cms-modal-body">
                    {error && <p className="admin-error" style={{ marginBottom: '0.75rem' }}>{error}</p>}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        <label className="cms-form-label">{t('admin.labels.existingSections')}</label>
                        {sections.length === 0 ? (
                            <p style={{ color: 'var(--ui-text-muted)', fontSize: '0.85rem' }}>
                                {t('admin.messages.noSections')}
                            </p>
                        ) : (
                            sections.map((s) => {
                                const count = items.filter((item) => item.section === s.id).length;
                                return (
                                    <div key={s.id} className="cms-section-item">
                                        <div>
                                            <strong>
                                                {getLocalized(s.title, s.id)}
                                            </strong>
                                            <span style={{ color: 'var(--ui-text-muted)', fontSize: '0.8rem', marginLeft: '0.45rem' }}>
                                                {formatNumber(count)} {itemLabel}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            className="cms-btn cms-btn-sm cms-btn-danger"
                                            onClick={() => handleDeleteSection(s)}
                                            disabled={count > 0}
                                            title={count > 0 ? t('admin.messages.cannotDeleteWhileItemsInSection').replace('{itemLabel}', itemLabel) : t('admin.actions.delete')}
                                        >
                                            {t('admin.actions.delete')}
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <form onSubmit={handleAddSection} className="cms-section-form">
                        <div className="cms-section-form-header">
                            <h4 className="cms-form-heading">
                                {t('admin.labels.addNewSection')}
                            </h4>
                            <div className="cms-lang-pills">
                                <button
                                    type="button"
                                    className={`cms-lang-pill-btn ${activeLangTab === 'kn' ? 'active' : ''}`}
                                    onClick={() => setActiveLangTab('kn')}
                                    aria-label={t('admin.labels.kannada')}
                                >
                                    {t('admin.labels.kannada')}
                                </button>
                                <button
                                    type="button"
                                    className={`cms-lang-pill-btn ${activeLangTab === 'en' ? 'active' : ''}`}
                                    onClick={() => setActiveLangTab('en')}
                                    aria-label={t('admin.labels.english')}
                                >
                                    {t('admin.labels.english')}
                                </button>
                            </div>
                        </div>

                        <div className="cms-form-group">
                            <label className="cms-form-label">
                                {t('admin.labels.title')} ({activeLangTab === 'kn' ? t('admin.labels.kannada') : t('admin.labels.english')}) <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                className="cms-input"
                                placeholder={activeLangTab === 'kn' ? t('admin.placeholders.sectionTitleKn') : t('admin.placeholders.sectionTitleEn')}
                                value={newTitle[activeLangTab]}
                                onChange={(e) =>
                                    setNewTitle({ ...newTitle, [activeLangTab]: e.target.value })
                                }
                            />
                        </div>

                        <div className="cms-section-form-actions">
                            <button type="submit" className="cms-btn cms-btn-primary">
                                {t('admin.actions.addSection')}
                            </button>
                        </div>
                    </form>
                </div>

                <div className="cms-modal-footer">
                    <button
                        type="button"
                        className="cms-btn cms-btn-secondary"
                        onClick={onClose}
                    >
                        {t('admin.actions.close')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CmsSectionsModal;
