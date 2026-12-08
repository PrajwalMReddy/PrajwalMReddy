import React, { useEffect, useMemo, useState } from 'react';
import CmsImageUploader from './CmsImageUploader';
import { useContent } from '../../../utils/ContentContext';
import { confirmAction, showAlert } from '../../../utils/adminDialog';

const DEFAULT_PHOTO = {
    filename: '',
    title: { en: '', kn: '' },
    date: { en: '', kn: '' },
    location: {
        place: { en: '', kn: '' },
        lat: '',
        lng: '',
    },
};

export const getPhotoSrc = (filename) => {
    if (!filename || typeof filename !== 'string') return '';
    const trimmed = filename.trim();
    if (!trimmed) return '';
    if (
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('data:') ||
        trimmed.startsWith('/')
    ) {
        return trimmed;
    }
    return `/${trimmed}`;
};

const CmsPhotography = ({ data, onSave, saving }) => {
    const { t, language, formatNumber } = useContent();

    const getLocalized = (obj, fallback = '') => {
        if (!obj) return fallback;
        if (typeof obj === 'string') return obj;
        const current = editLangTab || language;
        const alt = current === 'kn' ? 'en' : 'kn';
        return obj[current] || obj[alt] || Object.values(obj).find((v) => typeof v === 'string' && v.trim() !== '') || fallback;
    };

    const [search, setSearch] = useState('');
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingPhoto, setEditingPhoto] = useState(null);
    const [editLangTab, setEditLangTab] = useState(language || 'kn');
    const [fullscreenPhoto, setFullscreenPhoto] = useState(null);

    useEffect(() => {
        if (!isEditModalOpen && !fullscreenPhoto) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (fullscreenPhoto) {
                    setFullscreenPhoto(null);
                } else if (isEditModalOpen) {
                    setIsEditModalOpen(false);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isEditModalOpen, fullscreenPhoto]);

    // Unified photo list
    const photos = useMemo(() => {
        if (Array.isArray(data)) {
            return data.map((item, idx) => ({
                id: item.id || (item.filename ? item.filename.replace(/\.[^/.]+$/, '') : `photo-${idx}`),
                filename: item.filename || '',
                title: {
                    en: typeof item.title === 'object' ? item.title.en || '' : item.title || '',
                    kn: typeof item.title === 'object' ? item.title.kn || '' : '',
                },
                date: {
                    en: typeof item.date === 'object' ? item.date.en || '' : item.date || '',
                    kn: typeof item.date === 'object' ? item.date.kn || '' : '',
                },
                location: {
                    place: {
                        en: typeof item.location?.place === 'object' ? item.location?.place?.en || '' : item.location?.place || '',
                        kn: typeof item.location?.place === 'object' ? item.location?.place?.kn || '' : '',
                    },
                    lat: item.location?.lat ?? '',
                    lng: item.location?.lng ?? '',
                },
                _originalIndex: idx,
            }));
        }

        // Backwards compatibility fallback for { en: [], kn: [] }
        const enList = data?.en || [];
        const knList = data?.kn || [];
        return enList.map((enItem, idx) => {
            const knItem = knList.find((k) => k.filename === enItem.filename) || knList[idx] || {};
            return {
                id: enItem.id || (enItem.filename ? enItem.filename.replace(/\.[^/.]+$/, '') : `photo-${idx}`),
                filename: enItem.filename || '',
                title: { en: enItem.title || '', kn: knItem.title || '' },
                date: { en: enItem.date || '', kn: knItem.date || '' },
                location: {
                    place: {
                        en: enItem.location?.place || '',
                        kn: knItem.location?.place || '',
                    },
                    lat: enItem.location?.lat ?? knItem.location?.lat ?? '',
                    lng: enItem.location?.lng ?? knItem.location?.lng ?? '',
                },
                _originalIndex: idx,
            };
        });
    }, [data]);

    const filteredPhotos = useMemo(() => {
        return photos.filter((p) => {
            if (!search) return true;
            const query = search.toLowerCase();
            return (
                p.filename.toLowerCase().includes(query) ||
                p.title.en.toLowerCase().includes(query) ||
                p.title.kn.toLowerCase().includes(query) ||
                p.location.place.en.toLowerCase().includes(query) ||
                p.location.place.kn.toLowerCase().includes(query)
            );
        });
    }, [photos, search]);

    const handleDelete = async (index) => {
        const photo = photos[index];
        const label = getLocalized(photo.title, photo.filename);
        if (!(await confirmAction(t('admin.messages.confirmDelete'), { itemName: label }))) return;

        const updated = photos
            .filter((_, idx) => idx !== index)
            .map(({ _originalIndex, ...clean }) => clean);

        await onSave(updated, t('admin.cmsToast.deleted', { name: label }));
    };

    const handleOpenAddModal = () => {
        const today = new Date();
        const formattedDate = today.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });

        setEditingPhoto({
            ...DEFAULT_PHOTO,
            date: { en: formattedDate, kn: '' },
        });
        setEditLangTab(language || 'kn');
        setIsEditModalOpen(true);
    };

    const handleOpenEditModal = (photo, index) => {
        setEditingPhoto({
            ...photo,
            _index: index,
        });
        setEditLangTab(language || 'kn');
        setIsEditModalOpen(true);
    };

    const handleSavePhotoModal = async (e) => {
        e.preventDefault();
        if (!editingPhoto.filename.trim()) {
            showAlert(t('admin.ui.cmsPhotography.pleaseSelectAVercelHostedPicture'));
            return;
        }
        if (!editingPhoto.title.en.trim() && !editingPhoto.title.kn.trim()) {
            showAlert(t('admin.ui.cmsPhotography.aPhotoTitleInEnglishOr'));
            return;
        }

        const photoItem = {
            id: editingPhoto.id || editingPhoto.filename.trim().replace(/\.[^/.]+$/, ''),
            filename: editingPhoto.filename.trim(),
            title: {
                en: (editingPhoto.title.en || editingPhoto.title.kn).trim(),
                kn: (editingPhoto.title.kn || editingPhoto.title.en).trim(),
            },
            date: {
                en: (editingPhoto.date.en || editingPhoto.date.kn).trim(),
                kn: (editingPhoto.date.kn || editingPhoto.date.en).trim(),
            },
            location: {
                place: {
                    en: (editingPhoto.location.place.en || editingPhoto.location.place.kn).trim(),
                    kn: (editingPhoto.location.place.kn || editingPhoto.location.place.en).trim(),
                },
                lat: editingPhoto.location.lat !== '' && editingPhoto.location.lat !== null ? Number(editingPhoto.location.lat) : null,
                lng: editingPhoto.location.lng !== '' && editingPhoto.location.lng !== null ? Number(editingPhoto.location.lng) : null,
            },
        };

        const cleanPhotos = photos.map(({ _originalIndex, ...clean }) => clean);
        let updatedPhotos;

        if (editingPhoto._index !== undefined) {
            updatedPhotos = cleanPhotos.map((item, idx) => (idx === editingPhoto._index ? photoItem : item));
        } else {
            updatedPhotos = [photoItem, ...cleanPhotos];
        }

        setIsEditModalOpen(false);
        setEditingPhoto(null);
        await onSave(updatedPhotos, t('admin.cmsToast.photoSaved', { title: getLocalized(photoItem.title, photoItem.filename) }));
    };

    return (
        <div className="cms-container">
            {/* Ergonomic Action Bar */}
            <div className="cms-action-bar">
                <div className="cms-action-bar-left">
                    <div className="cms-search-wrap">
                        <span className="cms-search-icon">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                        </span>
                        <input
                            type="text"
                            placeholder={t('admin.placeholders.searchPhotos')}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="cms-search-input"
                        />
                    </div>

                    <span className="cms-meta-summary">
                        {formatNumber(filteredPhotos.length)} {t('admin.messages.of')} {formatNumber(photos.length)}
                    </span>
                </div>

                <div className="cms-action-bar-right">
                    <button
                        type="button"
                        className="cms-btn cms-btn-primary"
                        onClick={handleOpenAddModal}
                    >
                        {t('admin.actions.uploadPhoto')}
                    </button>
                </div>
            </div>

            {filteredPhotos.length === 0 ? (
                <div className="cms-empty-state">
                    <p className="cms-empty-title">{t('admin.messages.noPhotos')}</p>
                    <p className="cms-empty-text">{t('admin.messages.adjustSearch')}</p>
                </div>
            ) : (
                <div className="cms-list">
                    {filteredPhotos.map((photo) => {
                        const originalIndex = photo._originalIndex;
                        const imgUrl = getPhotoSrc(photo.filename);

                        return (
                            <div key={photo.filename || originalIndex} className="cms-item-row">
                                <div className="cms-item-main">
                                    {imgUrl ? (
                                        <img
                                            src={imgUrl}
                                            alt={getLocalized(photo.title, photo.filename)}
                                            className="cms-item-thumb"
                                            style={{ objectFit: 'cover', cursor: 'pointer' }}
                                            onClick={() => setFullscreenPhoto(photo)}
                                            onError={(e) => {
                                                e.target.style.opacity = '0.3';
                                            }}
                                        />
                                    ) : (
                                        <div
                                            className="cms-item-thumb"
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                background: '#f1f5f9',
                                                color: 'var(--ui-text-muted)',
                                                fontSize: '0.75rem',
                                                textAlign: 'center',
                                            }}
                                        >
                                            {t('admin.ui.cmsPhotography.noLink')}
                                        </div>
                                    )}

                                    <div className="cms-item-content">
                                        <div className="cms-item-header">
                                            <h4 className="cms-item-title">
                                                {getLocalized(photo.title, photo.filename)}
                                            </h4>
                                            {(photo.location?.place?.en || photo.location?.place?.kn) && (
                                                <span className="cms-tag cms-tag-section">
                                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '3px' }}>
                                                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                                        <circle cx="12" cy="10" r="3" />
                                                    </svg>
                                                    {getLocalized(photo.location?.place)}
                                                </span>
                                            )}
                                            {(photo.date?.en || photo.date?.kn) && (
                                                <span className="cms-date-tag">
                                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '3px' }}>
                                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                                        <line x1="16" y1="2" x2="16" y2="6" />
                                                        <line x1="8" y1="2" x2="8" y2="6" />
                                                        <line x1="3" y1="10" x2="21" y2="10" />
                                                    </svg>
                                                    {getLocalized(photo.date)}
                                                </span>
                                            )}
                                        </div>
                                        <p className="cms-item-desc" style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--ui-text-muted)' }}>
                                            {photo.filename}
                                        </p>
                                    </div>
                                </div>

                                <div className="cms-item-actions">
                                    <button
                                        type="button"
                                        className="cms-btn cms-btn-sm cms-btn-secondary"
                                        onClick={() => handleOpenEditModal(photo, originalIndex)}
                                    >
                                        {t('admin.actions.edit')}
                                    </button>
                                    <button
                                        type="button"
                                        className="cms-btn cms-btn-sm cms-btn-danger"
                                        onClick={() => handleDelete(originalIndex)}
                                    >
                                        {t('admin.actions.delete')}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add / Edit Photo Modal */}
            {isEditModalOpen && editingPhoto && (
                <div className="cms-modal-backdrop" onClick={() => setIsEditModalOpen(false)}>
                    <div className="cms-modal-content cms-modal-lg" onClick={(e) => e.stopPropagation()}>
                        <div className="cms-modal-header">
                            <h3 className="cms-modal-title">
                                {editingPhoto._index !== undefined
                                    ? t('admin.modals.editPhoto')
                                    : t('admin.modals.uploadPhoto')}
                            </h3>
                            <button
                                type="button"
                                className="cms-modal-close-btn"
                                onClick={() => setIsEditModalOpen(false)}
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSavePhotoModal}>
                            <div className="cms-modal-body">
                                <div className="cms-form-group">
                                    <CmsImageUploader
                                        folder="photography"
                                        label={t('admin.labels.photoFile')}
                                        value={editingPhoto.filename}
                                        onChange={(newFilename) =>
                                            setEditingPhoto((prev) => ({ ...prev, filename: newFilename }))
                                        }
                                        helpText="Select from Vercel hosted pictures, upload a file, or paste an external image link."
                                    />
                                </div>

                                <div className="cms-lang-pills">
                                    <button
                                        type="button"
                                        className={`cms-lang-pill-btn ${editLangTab === 'kn' ? 'active' : ''}`}
                                        onClick={() => setEditLangTab('kn')}
                                    >
                                        {t('admin.labels.kannada')}
                                    </button>
                                    <button
                                        type="button"
                                        className={`cms-lang-pill-btn ${editLangTab === 'en' ? 'active' : ''}`}
                                        onClick={() => setEditLangTab('en')}
                                    >
                                        {t('admin.labels.english')}
                                    </button>
                                </div>

                                {editLangTab === 'en' && (
                                    <>
                                        <div className="cms-form-group">
                                            <label className="cms-form-label">
                                                {t('admin.labels.photoTitle')}
                                            </label>
                                            <input
                                                type="text"
                                                className="cms-input"
                                                value={editingPhoto.title.en}
                                                onChange={(e) =>
                                                    setEditingPhoto({
                                                        ...editingPhoto,
                                                        title: { ...editingPhoto.title, en: e.target.value },
                                                    })
                                                }
                                                placeholder={t('admin.ui.cmsPhotography.examplePlaceholder1')}
                                            />
                                        </div>

                                        <div className="cms-form-row">
                                            <div className="cms-form-group">
                                                <label className="cms-form-label">{t('admin.labels.locationPlace')}</label>
                                                <input
                                                    type="text"
                                                    className="cms-input"
                                                    value={editingPhoto.location.place.en}
                                                    onChange={(e) =>
                                                        setEditingPhoto({
                                                            ...editingPhoto,
                                                            location: {
                                                                ...editingPhoto.location,
                                                                place: {
                                                                    ...editingPhoto.location.place,
                                                                    en: e.target.value,
                                                                },
                                                            },
                                                        })
                                                    }
                                                    placeholder={t('admin.ui.cmsPhotography.bengaluruKarnataka')}
                                                />
                                            </div>

                                            <div className="cms-form-group">
                                                <label className="cms-form-label">{t('admin.labels.date')}</label>
                                                <input
                                                    type="text"
                                                    className="cms-input"
                                                    value={editingPhoto.date.en}
                                                    onChange={(e) =>
                                                        setEditingPhoto({
                                                            ...editingPhoto,
                                                            date: { ...editingPhoto.date, en: e.target.value },
                                                        })
                                                    }
                                                    placeholder={t('admin.ui.cmsPhotography.december162023')}
                                                />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {editLangTab === 'kn' && (
                                    <>
                                        <div className="cms-form-group">
                                            <label className="cms-form-label">{t('admin.labels.photoTitle')}</label>
                                            <input
                                                type="text"
                                                className="cms-input"
                                                value={editingPhoto.title.kn}
                                                onChange={(e) =>
                                                    setEditingPhoto({
                                                        ...editingPhoto,
                                                        title: { ...editingPhoto.title, kn: e.target.value },
                                                    })
                                                }
                                                placeholder="ಹಳ್ಳಿ ಜೀವನ"
                                            />
                                        </div>

                                        <div className="cms-form-row">
                                            <div className="cms-form-group">
                                                <label className="cms-form-label">{t('admin.labels.locationPlace')}</label>
                                                <input
                                                    type="text"
                                                    className="cms-input"
                                                    value={editingPhoto.location.place.kn}
                                                    onChange={(e) =>
                                                        setEditingPhoto({
                                                            ...editingPhoto,
                                                            location: {
                                                                ...editingPhoto.location,
                                                                place: {
                                                                    ...editingPhoto.location.place,
                                                                    kn: e.target.value,
                                                                },
                                                            },
                                                        })
                                                    }
                                                    placeholder="ಬೆಂಗಳೂರು, ಕರ್ನಾಟಕ"
                                                />
                                            </div>

                                            <div className="cms-form-group">
                                                <label className="cms-form-label">{t('admin.labels.date')}</label>
                                                <input
                                                    type="text"
                                                    className="cms-input"
                                                    value={editingPhoto.date.kn}
                                                    onChange={(e) =>
                                                        setEditingPhoto({
                                                            ...editingPhoto,
                                                            date: { ...editingPhoto.date, kn: e.target.value },
                                                        })
                                                    }
                                                    placeholder="ಡಿಸೆಂಬರ್ ೧೬, ೨೦೨೩"
                                                />
                                            </div>
                                        </div>
                                    </>
                                )}

                                <div className="cms-form-row">
                                    <div className="cms-form-group">
                                        <label className="cms-form-label">{t('admin.labels.latitude')} {t('admin.ui.cmsPhotography.optional')}</label>
                                        <input
                                            type="number"
                                            step="any"
                                            className="cms-input"
                                            placeholder={t('admin.ui.cmsPhotography.examplePlaceholder2')}
                                            value={editingPhoto.location.lat}
                                            onChange={(e) =>
                                                setEditingPhoto({
                                                    ...editingPhoto,
                                                    location: { ...editingPhoto.location, lat: e.target.value },
                                                })
                                            }
                                        />
                                    </div>

                                    <div className="cms-form-group">
                                        <label className="cms-form-label">{t('admin.labels.longitude')} {t('admin.ui.cmsPhotography.optional')}</label>
                                        <input
                                            type="number"
                                            step="any"
                                            className="cms-input"
                                            placeholder={t('admin.ui.cmsPhotography.examplePlaceholder3')}
                                            value={editingPhoto.location.lng}
                                            onChange={(e) =>
                                                setEditingPhoto({
                                                    ...editingPhoto,
                                                    location: { ...editingPhoto.location, lng: e.target.value },
                                                })
                                            }
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="cms-modal-footer">
                                <button
                                    type="button"
                                    className="cms-btn cms-btn-secondary"
                                    onClick={() => setIsEditModalOpen(false)}
                                >
                                    {t('admin.actions.cancel')}
                                </button>
                                <button
                                    type="submit"
                                    className="cms-btn cms-btn-primary"
                                    disabled={saving}
                                >
                                    {saving
                                        ? t('admin.actions.saving')
                                        : (editingPhoto._index !== undefined
                                            ? t('admin.actions.save')
                                            : t('admin.actions.uploadPhoto'))}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Fullscreen Photo Zoom Modal */}
            {fullscreenPhoto && (
                <div className="cms-photo-fullscreen-modal" onClick={() => setFullscreenPhoto(null)}>
                    <div
                        style={{
                            maxWidth: '90vw',
                            maxHeight: '90vh',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            position: 'relative',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="cms-modal-close-btn"
                            style={{ position: 'absolute', top: -36, right: 0, color: '#ffffff' }}
                            onClick={() => setFullscreenPhoto(null)}
                        >
                            {t('admin.ui.cmsPhotography.close')}
                        </button>
                        {fullscreenPhoto.filename ? (
                            <img
                                src={getPhotoSrc(fullscreenPhoto.filename)}
                                alt={fullscreenPhoto.title.en}
                                className="cms-photo-fullscreen-img"
                            />
                        ) : (
                            <div style={{ color: '#fff', padding: '3rem', textAlign: 'center' }}>
                                {t('admin.ui.cmsPhotography.noImageLinkProvided')}
                            </div>
                        )}
                        <div
                            style={{
                                marginTop: '1rem',
                                color: '#ffffff',
                                textAlign: 'center',
                                background: 'rgba(15, 23, 42, 0.85)',
                                padding: '0.5rem 1.2rem',
                                borderRadius: '9999px',
                                fontSize: '0.85rem',
                            }}
                        >
                            <strong>{fullscreenPhoto.title.en}</strong>
                            {fullscreenPhoto.location.place.en && (
                                <span> &bull; {fullscreenPhoto.location.place.en}</span>
                            )}
                            {fullscreenPhoto.date.en && <span> &bull; {fullscreenPhoto.date.en}</span>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CmsPhotography;
