import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import PersonModal from './networking/PersonModal';
import { getFollowUpDisplay } from './networking/followUpUtils';
import { confirmAction, notify, showAlert } from '../../utils/adminDialog';

const NETWORKING_API = '/api/networking/people';
function normalizeWebsiteUrl(input = '') {
    let val = input.trim();
    if (!val) return '';
    if (val.startsWith('http://') || val.startsWith('https://')) return val;
    if (val.startsWith('linkedin.com')) return `https://${val}`;
    return `https://${val}`;
}

function extractPersonTags(person) {
    if (!person) return [];
    const raw = person.tags;
    if (Array.isArray(raw)) {
        return raw
            .flatMap((t) => String(t || '').split(','))
            .map((s) => s.trim().replace(/^#/, ''))
            .filter(Boolean);
    }
    if (typeof raw === 'string') {
        return raw
            .split(',')
            .map((s) => s.trim().replace(/^#/, ''))
            .filter(Boolean);
    }
    return [];
}

function getInitials(name = '') {
    const words = String(name).trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    const first = Array.from(words[0])[0] || '';
    const last = words.length > 1 ? Array.from(words[words.length - 1])[0] || '' : '';
    return (first + last).toUpperCase();
}

function getAvatarHue(name = '') {
    let hash = 0;
    for (const ch of String(name)) hash = (hash * 31 + ch.codePointAt(0)) % 360;
    return hash;
}

const SELECTED_TAGS_KEY = 'admin_networking_selected_tags';

const NetworkingAdmin = () => {
    const { t, formatDate, formatNumber } = useContent();
    const [people, setPeople] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [search, setSearch] = useState('');

    // Form state (Add Person)
    const [formData, setFormData] = useState({
        name: '',
        website: '',
        whereMet: '',
        tags: '',
        notes: '',
    });

    // Tag filter state
    const [selectedTags, setSelectedTags] = useState(() => {
        try {
            const saved = localStorage.getItem(SELECTED_TAGS_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    return new Set(parsed.map((s) => String(s).toLowerCase()));
                }
            }
        } catch {
            // ignore localStorage parse error
        }
        return new Set();
    });
    const [isTagDropdownOpen, setIsTagDropdownOpen] = useState(false);
    const [tagFilterSearch, setTagFilterSearch] = useState('');
    const tagDropdownRef = useRef(null);

    // Person Modal state (Edit Person & Follow-up)
    const [selectedPersonForModal, setSelectedPersonForModal] = useState(null);

    // Interaction history shown inline on contact cards, loaded on first expand
    const [expandedHistoryIds, setExpandedHistoryIds] = useState(() => new Set());
    const [historyByPerson, setHistoryByPerson] = useState({});

    const loadHistory = useCallback(async (personId) => {
        setHistoryByPerson((prev) => ({ ...prev, [personId]: { loading: true, items: prev[personId]?.items || [] } }));
        try {
            const res = await fetch(`/api/networking/interactions?personId=${encodeURIComponent(personId)}`, {
                credentials: 'include',
            });
            if (!res.ok) throw new Error(t('admin.errors.loadFailed'));
            const data = await res.json();
            setHistoryByPerson((prev) => ({ ...prev, [personId]: { loading: false, items: Array.isArray(data) ? data : [] } }));
        } catch (err) {
            setHistoryByPerson((prev) => ({ ...prev, [personId]: { loading: false, items: [], error: true } }));
        }
    }, [t]);

    const toggleHistory = (personId) => {
        setExpandedHistoryIds((prev) => {
            const next = new Set(prev);
            if (next.has(personId)) {
                next.delete(personId);
            } else {
                next.add(personId);
                if (!historyByPerson[personId] || historyByPerson[personId].error) {
                    loadHistory(personId);
                }
            }
            return next;
        });
    };
    // Long notes on an open card stay cut short until "Show more" is clicked
    const [fullNotesIds, setFullNotesIds] = useState(() => new Set());
    const toggleFullNotes = (personId) => {
        setFullNotesIds((prev) => {
            const next = new Set(prev);
            if (next.has(personId)) next.delete(personId);
            else next.add(personId);
            return next;
        });
    };
    const formRef = useRef(null);

    const loadPeople = useCallback(async () => {
        try {
            setError('');
            const res = await fetch(NETWORKING_API, {
                credentials: 'include',
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(t('admin.errors.loadFailed'));
            }

            const rawPeople = Array.isArray(data.people) ? data.people : [];
            setPeople(rawPeople);
        } catch (err) {
            setError(err.message || t('admin.errors.loadFailed'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        document.title = t('pageTitles.adminNetworking');
    }, [t]);

    useEffect(() => {
        loadPeople();
    }, [loadPeople]);

    // Persist selected tags to localStorage
    useEffect(() => {
        try {
            localStorage.setItem(
                SELECTED_TAGS_KEY,
                JSON.stringify(Array.from(selectedTags))
            );
        } catch {
            // ignore storage error
        }
    }, [selectedTags]);

    // Close tag dropdown on click outside or Escape
    useEffect(() => {
        if (!isTagDropdownOpen) return;
        const handleClickOutside = (e) => {
            if (tagDropdownRef.current && !tagDropdownRef.current.contains(e.target)) {
                setIsTagDropdownOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsTagDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isTagDropdownOpen]);

    // Available tags aggregated from all people
    const allAvailableTags = useMemo(() => {
        const tagMap = new Map();
        people.forEach((person) => {
            const personTags = extractPersonTags(person);
            personTags.forEach((tag) => {
                const lower = tag.toLowerCase();
                if (tagMap.has(lower)) {
                    tagMap.get(lower).count += 1;
                } else {
                    tagMap.set(lower, {
                        key: lower,
                        label: tag,
                        count: 1,
                    });
                }
            });
        });
        return Array.from(tagMap.values()).sort((a, b) => a.label.localeCompare(b.label));
    }, [people]);

    const filteredDropdownTags = useMemo(() => {
        const q = tagFilterSearch.trim().toLowerCase();
        if (!q) return allAvailableTags;
        return allAvailableTags.filter((t) => t.label.toLowerCase().includes(q));
    }, [allAvailableTags, tagFilterSearch]);

    const toggleTag = useCallback((tagKey) => {
        setSelectedTags((prev) => {
            const next = new Set(prev);
            if (next.has(tagKey)) {
                next.delete(tagKey);
            } else {
                next.add(tagKey);
            }
            return next;
        });
    }, []);

    const selectAllTags = useCallback(() => {
        const allKeys = new Set(allAvailableTags.map((t) => t.key));
        setSelectedTags(allKeys);
    }, [allAvailableTags]);

    const clearAllTags = useCallback(() => {
        setSelectedTags(new Set());
    }, []);

    // Filtered People by Search Query & Selected Tags
    const searchFilteredPeople = useMemo(() => {
        const query = search.trim().toLowerCase();

        return people.filter((person) => {
            const personTags = extractPersonTags(person);

            if (selectedTags.size > 0) {
                const lowerTags = personTags.map((t) => t.toLowerCase());
                const hasMatchingTag = lowerTags.some((t) => selectedTags.has(t));
                if (!hasMatchingTag) {
                    return false;
                }
            }

            if (!query) return true;

            const nameMatch = (person.name || '').toLowerCase().includes(query);
            const whereMetMatch = (person.whereMet || person.howMet || '').toLowerCase().includes(query);
            const notesMatch = (person.notes || '').toLowerCase().includes(query);
            const websiteMatch = (person.website || person.linkedin || '').toLowerCase().includes(query);
            const roleMatch = (person.role || '').toLowerCase().includes(query);
            const companyMatch = (person.company || '').toLowerCase().includes(query);
            const emailMatch = (person.email || '').toLowerCase().includes(query);
            const locationMatch = (person.location || '').toLowerCase().includes(query);
            const followUpMatch = (person.followUpNotes || '').toLowerCase().includes(query);
            const contactedMatch = (person.lastInteractionAt || '').toLowerCase().includes(query);
            const tagMatch = personTags.some((t) => t.toLowerCase().includes(query));

            return (
                nameMatch ||
                whereMetMatch ||
                notesMatch ||
                websiteMatch ||
                roleMatch ||
                companyMatch ||
                emailMatch ||
                locationMatch ||
                followUpMatch ||
                contactedMatch ||
                tagMatch
            );
        });
    }, [people, search, selectedTags]);

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        const trimmedName = formData.name.trim();
        if (!trimmedName) {
            setFormError(t('admin.networkingSection.nameRequiredError'));
            return;
        }

        try {
            setSubmitting(true);
            setFormError('');

            const normalizedUrl = normalizeWebsiteUrl(formData.website);
            const parsedTags = typeof formData.tags === 'string'
                ? formData.tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean)
                : (Array.isArray(formData.tags) ? formData.tags : []);

            const payload = {
                name: trimmedName,
                website: normalizedUrl,
                linkedin: normalizedUrl,
                whereMet: formData.whereMet.trim(),
                tags: parsedTags,
                notes: formData.notes.trim(),
            };

            const res = await fetch(NETWORKING_API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(t('admin.errors.saveFailed'));
            }

            // Reset form
            setFormData({
                name: '',
                website: '',
                whereMet: '',
                tags: '',
                notes: '',
            });
            await loadPeople();
        } catch (err) {
            setFormError(err.message || t('admin.errors.saveFailed'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleResetForm = () => {
        setFormData({
            name: '',
            website: '',
            whereMet: '',
            tags: '',
            notes: '',
        });
        setFormError('');
    };

    const handleSavePersonModal = async (id, payload) => {
        try {
            const res = await fetch(`${NETWORKING_API}/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(t('admin.errors.saveFailed'));
            }

            setSelectedPersonForModal(null);
            await loadPeople();
        } catch (err) {
            showAlert(err.message || t('admin.errors.saveFailed'));
        }
    };

    const handleDeletePerson = async (person) => {
        if (!person) return;
        if (!(await confirmAction(t('admin.networkingSection.deleteConfirm'), { itemName: person.name || undefined }))) return;

        try {
            const res = await fetch(`${NETWORKING_API}/${person.id}`, {
                method: 'DELETE',
                credentials: 'include',
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(t('admin.errors.deleteFailed'));
            }

            setSelectedPersonForModal(null);
            await loadPeople();
            notify(person.name ? t('admin.dialog.deletedNamed', { name: person.name }) : t('admin.dialog.deleted'));
        } catch (err) {
            showAlert(err.message || t('admin.errors.deleteFailed'));
        }
    };

    const hasFormData = Boolean(formData.name || formData.website || formData.whereMet || formData.tags || formData.notes);

    return (
        <AdminLayout title={t('admin.networkingSection.title')}>
            <div className="admin-networking-page">
                {/* Add Person Card Form */}
                <div className="admin-networking-form-card">
                    <form
                        ref={formRef}
                        className="admin-networking-form"
                        onSubmit={handleFormSubmit}
                    >
                        <h3 className="admin-networking-form-title">
                            {t('admin.networkingSection.addPerson')}
                        </h3>

                        {/* Row 1: 4 Fields (Name, Website, Where Met, Tags) */}
                        <div className="admin-networking-form-row">
                            <label className="admin-networking-form-field">
                                <span>{t('admin.networkingSection.name')}</span>
                                <input
                                    type="text"
                                    placeholder={t('admin.networkingSection.namePlaceholder')}
                                    data-shortcut="new"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    required
                                />
                            </label>

                            <label className="admin-networking-form-field">
                                <span>{t('admin.networkingSection.website')}</span>
                                <input
                                    type="text"
                                    placeholder={t('admin.networkingSection.websitePlaceholder')}
                                    value={formData.website}
                                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                                />
                            </label>

                            <label className="admin-networking-form-field">
                                <span>{t('admin.networkingSection.whereMet')}</span>
                                <input
                                    type="text"
                                    placeholder={t('admin.networkingSection.whereMetPlaceholder')}
                                    value={formData.whereMet}
                                    onChange={(e) => setFormData({ ...formData, whereMet: e.target.value })}
                                />
                            </label>

                            <label className="admin-networking-form-field">
                                <span>{t('admin.networkingSection.tags')}</span>
                                <input
                                    type="text"
                                    placeholder={t('admin.networkingSection.tagsPlaceholder')}
                                    value={formData.tags}
                                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                                    autoComplete="off"
                                />
                            </label>
                        </div>

                        {/* Row 2: Notes Field with Add Person next to it */}
                        <div className="admin-networking-form-bottom-row">
                            <label className="admin-networking-form-field admin-networking-form-field-notes">
                                <span>{t('admin.networkingSection.notes')}</span>
                                <textarea
                                    rows={2}
                                    placeholder={t('admin.networkingSection.notesPlaceholder')}
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                />
                            </label>

                            <div className="admin-networking-form-actions-inline">
                                {hasFormData && (
                                    <button
                                        type="button"
                                        className="admin-networking-btn-cancel"
                                        onClick={handleResetForm}
                                    >
                                        {t('admin.networkingSection.cancel')}
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    className="admin-networking-btn-submit"
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? t('admin.networkingSection.saving')
                                        : t('admin.networkingSection.addPersonBtn')}
                                </button>
                            </div>
                        </div>

                        {formError && <p className="admin-error" style={{ marginTop: '0.5rem' }}>{formError}</p>}
                    </form>
                </div>

                {/* Controls Group: Search Bar & Tag Filter Dropdown */}
                <div className="admin-todo-controls-group admin-networking-controls-group">
                    <div className="admin-todo-search-wrap">
                        <span className="admin-todo-search-icon" aria-hidden="true">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                        </span>
                        <input
                            type="text"
                            placeholder={t('admin.networkingSection.searchPlaceholder')}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape' && search) {
                                    e.stopPropagation();
                                    setSearch('');
                                }
                            }}
                            className="admin-todo-search-input"
                            data-shortcut="search"
                            aria-label={t('admin.networkingSection.searchAriaLabel')}
                        />
                        {search && (
                            <button
                                type="button"
                                className="admin-todo-search-clear"
                                onClick={() => setSearch('')}
                                aria-label={t('admin.networkingSection.clearSearch')}
                                title={t('admin.networkingSection.clearSearch')}
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    {/* Tag Filter Dropdown Button & Popover */}
                    <div className="admin-todo-tag-filter-wrap" ref={tagDropdownRef}>
                        <button
                            type="button"
                            className={`admin-todo-tag-filter-btn ${selectedTags.size > 0 ? 'has-active' : ''} ${isTagDropdownOpen ? 'is-open' : ''}`}
                            onClick={() => setIsTagDropdownOpen((prev) => !prev)}
                            aria-expanded={isTagDropdownOpen}
                            title={t('admin.networkingSection.filterByTags')}
                        >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                <line x1="7" y1="7" x2="7.01" y2="7" />
                            </svg>
                            <span>{t('admin.networkingSection.tags')}</span>
                            {selectedTags.size > 0 && (
                                <span className="admin-todo-tag-filter-badge">
                                    {formatNumber(selectedTags.size)}
                                </span>
                            )}
                            <svg className={`admin-todo-tag-filter-arrow ${isTagDropdownOpen ? 'rotated' : ''}`} width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>

                        {isTagDropdownOpen && (
                            <div className="admin-todo-tag-dropdown-menu">
                                <div className="admin-todo-tag-dropdown-header">
                                    <span className="admin-todo-tag-dropdown-title">
                                        {t('admin.networkingSection.filterByTags')}
                                    </span>
                                </div>

                                {allAvailableTags.length > 5 && (
                                    <div className="admin-todo-tag-dropdown-search">
                                        <input
                                            type="text"
                                            placeholder={t('admin.networkingSection.searchTagsPlaceholder')}
                                            value={tagFilterSearch}
                                            onChange={(e) => setTagFilterSearch(e.target.value)}
                                            className="admin-todo-tag-dropdown-search-input"
                                            autoFocus
                                        />
                                    </div>
                                )}

                                <div className="admin-todo-tag-dropdown-list">
                                    {allAvailableTags.length === 0 ? (
                                        <div className="admin-todo-tag-dropdown-empty">
                                            {t('admin.networkingSection.noTagsFound')}
                                        </div>
                                    ) : filteredDropdownTags.length === 0 ? (
                                        <div className="admin-todo-tag-dropdown-empty">
                                            {t('admin.networkingSection.noMatchingTags')}
                                        </div>
                                    ) : (
                                        filteredDropdownTags.map((tag) => {
                                            const isSelected = selectedTags.has(tag.key);
                                            return (
                                                <button
                                                    key={tag.key}
                                                    type="button"
                                                    className={`admin-todo-tag-dropdown-item ${isSelected ? 'is-selected' : ''}`}
                                                    onClick={() => toggleTag(tag.key)}
                                                >
                                                    <span className={`admin-todo-tag-checkbox ${isSelected ? 'checked' : ''}`}>
                                                        {isSelected && (
                                                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="20 6 9 17 4 12" />
                                                            </svg>
                                                        )}
                                                    </span>
                                                    <span className="admin-todo-tag-dropdown-item-name">
                                                        {tag.label}
                                                    </span>
                                                    <span className="admin-todo-tag-dropdown-item-count">
                                                        {formatNumber(tag.count)}
                                                    </span>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>

                                {allAvailableTags.length > 0 && (
                                    <div className="admin-todo-tag-dropdown-footer">
                                        <span className="admin-todo-tag-dropdown-summary">
                                            {t('admin.networkingSection.selectedCount').replace('{count}', formatNumber(selectedTags.size))}
                                        </span>
                                        <div className="admin-todo-tag-dropdown-footer-actions">
                                            {selectedTags.size < allAvailableTags.length && (
                                                <button
                                                    type="button"
                                                    className="admin-todo-tag-dropdown-select-all-btn"
                                                    onClick={selectAllTags}
                                                >
                                                    {t('admin.networkingSection.selectAllTags')}
                                                </button>
                                            )}
                                            {selectedTags.size > 0 && (
                                                <button
                                                    type="button"
                                                    className="admin-todo-tag-dropdown-clear-btn"
                                                    onClick={clearAllTags}
                                                >
                                                    {t('admin.networkingSection.clearTags')}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Error Banner */}
                {error && (
                    <div className="admin-error-banner">
                        {error}
                    </div>
                )}

                {/* Contact Cards Grid */}
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '3.5rem 0', color: 'var(--text-muted)' }}>
                        {t('admin.networkingSection.loadingContacts')}
                    </div>
                ) : people.length === 0 ? (
                    <p className="admin-empty">
                        {t('admin.networkingSection.noContacts')}
                    </p>
                ) : searchFilteredPeople.length === 0 ? (
                    <p className="admin-empty">
                        {selectedTags.size > 0 && search
                            ? t('admin.networkingSection.noMatchingFilterContacts')
                            : selectedTags.size > 0
                            ? t('admin.networkingSection.noMatchingTagContacts')
                            : t('admin.networkingSection.noMatch')}
                    </p>
                ) : (
                    <div className="admin-networking-grid">
                        {searchFilteredPeople.map((person) => {
                            const whereMet = person.whereMet || person.howMet;
                            const followUpInfo = getFollowUpDisplay(person, t, formatDate);
                            const isHistoryOpen = expandedHistoryIds.has(person.id);
                            const history = historyByPerson[person.id];
                            const historyToggleTitle = isHistoryOpen
                                ? t('admin.networkingSection.hideHistory')
                                : t('admin.networkingSection.showHistory');

                            return (
                                <div
                                    key={person.id}
                                    className={`admin-networking-card ${followUpInfo?.isOverdue ? 'has-overdue' : followUpInfo ? 'has-followup' : ''}${isHistoryOpen ? ' is-expanded' : ''}`}
                                >
                                    <div className="admin-networking-card-main">
                                    {/* Header: avatar, name, where met, quick actions */}
                                    <div className="admin-networking-card-top">
                                        <div
                                            className="admin-networking-card-avatar"
                                            style={{ '--avatar-hue': getAvatarHue(person.name) }}
                                            aria-hidden="true"
                                        >
                                            {getInitials(person.name)}
                                        </div>

                                        <div className="admin-networking-card-header-info">
                                            <div className="admin-networking-card-name-row">
                                                <h4
                                                    className="admin-networking-card-name is-expandable"
                                                    role="button"
                                                    tabIndex={0}
                                                    aria-expanded={isHistoryOpen}
                                                    title={historyToggleTitle}
                                                    onClick={() => toggleHistory(person.id)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' || e.key === ' ') {
                                                            e.preventDefault();
                                                            toggleHistory(person.id);
                                                        }
                                                    }}
                                                >
                                                    {person.name}
                                                </h4>
                                                {(person.website || person.linkedin) && (
                                                    <a
                                                        href={person.website || person.linkedin}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="admin-networking-card-web-icon"
                                                        title={t('admin.networkingSection.website')}
                                                        aria-label={t('admin.networkingSection.website')}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                                            <polyline points="15 3 21 3 21 9" />
                                                            <line x1="10" y1="14" x2="21" y2="3" />
                                                        </svg>
                                                    </a>
                                                )}
                                            </div>
                                            {whereMet && (
                                                <div className="admin-networking-card-subline" title={`${t('admin.networkingSection.metLabel')} ${whereMet}`}>
                                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                                        <circle cx="12" cy="10" r="3" />
                                                    </svg>
                                                    <span>{whereMet}</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="admin-networking-card-quick-actions">
                                            <button
                                                type="button"
                                                className="admin-networking-card-icon-btn"
                                                onClick={() => setSelectedPersonForModal(person)}
                                                title={t('admin.networkingSection.editBtn')}
                                                aria-label={t('admin.networkingSection.editBtn')}
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <path d="M12 20h9" />
                                                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                                </svg>
                                            </button>
                                            <button
                                                type="button"
                                                className="admin-networking-card-icon-btn is-danger"
                                                onClick={() => handleDeletePerson(person)}
                                                title={t('admin.networkingSection.deleteBtn')}
                                                aria-label={t('admin.networkingSection.deleteBtn')}
                                            >
                                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <polyline points="3 6 5 6 21 6" />
                                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Follow-up / Overdue Banner (Visible once scheduled date is reached) */}
                                    {followUpInfo && (
                                        <div
                                            className={followUpInfo.isOverdue ? 'admin-networking-card-overdue' : 'admin-networking-card-followup'}
                                            onClick={() => setSelectedPersonForModal(person)}
                                            title={t('admin.networkingSection.editBtn')}
                                        >
                                            <span className={followUpInfo.isOverdue ? 'admin-networking-card-overdue-badge' : 'admin-networking-card-followup-badge'}>
                                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    {followUpInfo.isOverdue ? (
                                                        <>
                                                            <circle cx="12" cy="12" r="10" />
                                                            <line x1="12" y1="8" x2="12" y2="12" />
                                                            <line x1="12" y1="16" x2="12.01" y2="16" />
                                                        </>
                                                    ) : (
                                                        <>
                                                            <circle cx="12" cy="12" r="10" />
                                                            <polyline points="12 6 12 12 16 14" />
                                                        </>
                                                    )}
                                                </svg>
                                                {followUpInfo.label}{followUpInfo.date ? ` (${followUpInfo.date})` : ''}
                                            </span>
                                            <span className={followUpInfo.isOverdue ? 'admin-networking-card-overdue-title' : 'admin-networking-card-followup-title'}>
                                                {followUpInfo.title}
                                            </span>
                                        </div>
                                    )}

                                    {/* Middle: Notes box */}
                                    {person.notes ? (() => {
                                        const isLongNotes = person.notes.length > 700 || person.notes.split('\n').length > 12;
                                        const showFullNotes = fullNotesIds.has(person.id);
                                        const isCut = isHistoryOpen && isLongNotes && !showFullNotes;
                                        return (
                                            <div className="admin-networking-card-notes-block">
                                                <p
                                                    className={`admin-networking-card-notes${isCut ? ' is-cut' : ''}`}
                                                    title={isHistoryOpen ? undefined : person.notes}
                                                >
                                                    {person.notes}
                                                </p>
                                                {isHistoryOpen && isLongNotes && (
                                                    <button
                                                        type="button"
                                                        className="admin-networking-card-notes-more"
                                                        aria-expanded={showFullNotes}
                                                        onClick={() => toggleFullNotes(person.id)}
                                                    >
                                                        {showFullNotes
                                                            ? t('admin.networkingSection.showLessNotes')
                                                            : t('admin.networkingSection.showMoreNotes')}
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })() : (
                                        <div className="admin-networking-card-notes-block">
                                            <p className="admin-networking-card-notes is-empty">{t('admin.networkingSection.noNotesEmpty')}</p>
                                        </div>
                                    )}

                                    {/* Bottom: tags, and the history toggle while closed */}
                                    {(!isHistoryOpen || extractPersonTags(person).length > 0) && (
                                    <div className="admin-networking-card-footer">
                                        <div className="admin-networking-card-tags">
                                            {extractPersonTags(person).map((tagStr, idx) => {
                                                const isTagSelected = selectedTags.has(tagStr.toLowerCase());
                                                return (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        className={`admin-networking-tag-badge ${isTagSelected ? 'is-active' : ''}`}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            toggleTag(tagStr.toLowerCase());
                                                        }}
                                                        title={isTagSelected ? t('admin.networkingSection.activeTagFilter', { tag: tagStr }) : t('admin.networkingSection.filterByTag', { tag: tagStr })}
                                                    >
                                                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                                                            <line x1="7" y1="7" x2="7.01" y2="7" />
                                                        </svg>
                                                        <span>{tagStr}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {!isHistoryOpen && (
                                        <button
                                            type="button"
                                            className="admin-networking-card-history-toggle"
                                            onClick={() => toggleHistory(person.id)}
                                            aria-expanded={isHistoryOpen}
                                            title={historyToggleTitle}
                                        >
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <circle cx="12" cy="12" r="10" />
                                                <polyline points="12 6 12 12 16 14" />
                                            </svg>
                                            {person.lastInteractionAt ? (
                                                <span>{formatDate(person.lastInteractionAt)}</span>
                                            ) : (
                                                <span>{t('admin.networkingSection.historyBtn')}</span>
                                            )}
                                            <svg className="admin-networking-card-history-chevron" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <polyline points="6 9 12 15 18 9" />
                                            </svg>
                                        </button>
                                        )}
                                    </div>
                                    )}
                                    </div>

                                    {/* Interaction history panel, readable without opening the edit modal */}
                                    {isHistoryOpen && (
                                        <div className="admin-networking-card-history">
                                            <div className="admin-networking-card-history-head">
                                                <span className="admin-networking-card-history-title">
                                                    {t('admin.networkingSection.interactionHistoryTitle')}
                                                </span>
                                                {history && !history.loading && !history.error && history.items.length > 0 && (
                                                    <span className="admin-networking-card-history-count">{formatNumber(history.items.length)}</span>
                                                )}
                                                <button
                                                    type="button"
                                                    className="admin-networking-card-icon-btn admin-networking-card-history-close"
                                                    onClick={() => toggleHistory(person.id)}
                                                    aria-expanded={isHistoryOpen}
                                                    title={historyToggleTitle}
                                                    aria-label={historyToggleTitle}
                                                >
                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <line x1="18" y1="6" x2="6" y2="18" />
                                                        <line x1="6" y1="6" x2="18" y2="18" />
                                                    </svg>
                                                </button>
                                            </div>
                                            {!history || history.loading ? (
                                                <p className="admin-networking-interactions-empty">{t('admin.networkingSection.loadingHistory')}</p>
                                            ) : history.error ? (
                                                <p className="admin-networking-interactions-empty">{t('admin.errors.loadFailed')}</p>
                                            ) : history.items.length === 0 ? (
                                                <p className="admin-networking-interactions-empty">{t('admin.networkingSection.noInteractions')}</p>
                                            ) : (
                                                <ol className="admin-networking-card-timeline">
                                                    {history.items.map((item) => (
                                                        <li key={item.id} className="admin-networking-card-timeline-item">
                                                            <span className="admin-networking-card-timeline-date">
                                                                {item.date ? formatDate(item.date) : t('admin.ui.personModal.noDate')}
                                                            </span>
                                                            <span className="admin-networking-card-timeline-summary">{item.summary}</span>
                                                            {item.notes && (
                                                                <span className="admin-networking-card-timeline-notes">{item.notes}</span>
                                                            )}
                                                        </li>
                                                    ))}
                                                </ol>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Full View Modal for Editing Person & Follow-up */}
            <PersonModal
                person={selectedPersonForModal}
                isOpen={Boolean(selectedPersonForModal)}
                onClose={() => {
                    const closedId = selectedPersonForModal?.id;
                    setSelectedPersonForModal(null);
                    loadPeople();
                    if (closedId && expandedHistoryIds.has(closedId)) {
                        loadHistory(closedId);
                    } else if (closedId) {
                        setHistoryByPerson((prev) => {
                            const next = { ...prev };
                            delete next[closedId];
                            return next;
                        });
                    }
                }}
                onSave={handleSavePersonModal}
                onDelete={handleDeletePerson}
            />
        </AdminLayout>
    );
};

export default NetworkingAdmin;
