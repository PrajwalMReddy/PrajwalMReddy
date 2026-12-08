import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import {
    REMINDERS_API,
    REMINDER_REPEATS,
    DEFAULT_REPEAT,
    DEFAULT_LEAD_DAYS,
    getNextOccurrenceKey,
} from './reminderUtils';
import { confirmAction, notify } from '../../../utils/adminDialog';

const PASSED_GROUP = 'passed';

const emptyForm = () => ({
    title: '',
    date: '',
    repeat: DEFAULT_REPEAT,
    leadDays: String(DEFAULT_LEAD_DAYS),
    note: '',
});

const RecurringRemindersModal = ({ isOpen, onClose, reminders, onChange }) => {
    const { t, formatDate, formatNumber } = useContent();
    const [form, setForm] = useState(emptyForm);
    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const nameInputRef = useRef(null);
    const bodyRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (!isOpen) {
            setForm(emptyForm());
            setFormOpen(false);
            setEditingId(null);
            setError('');
            setSearch('');
        }
    }, [isOpen]);

    // Bring the form into view and focus the name when it opens
    useEffect(() => {
        if (formOpen) {
            if (bodyRef.current) bodyRef.current.scrollTop = 0;
            if (nameInputRef.current) nameInputRef.current.focus();
        }
    }, [formOpen, editingId]);

    // Soonest first, grouped by the month of the next date; passed one-time reminders last
    const groups = useMemo(() => {
        const query = search.trim().toLowerCase();
        const items = reminders
            .filter((r) => !query ||
                (r.title || '').toLowerCase().includes(query) ||
                (r.note || '').toLowerCase().includes(query))
            .map((reminder) => ({ reminder, nextKey: getNextOccurrenceKey(reminder) }))
            .sort((a, b) => String(a.nextKey || '9999').localeCompare(String(b.nextKey || '9999')));

        const map = new Map();
        items.forEach((item) => {
            const key = item.nextKey ? item.nextKey.slice(0, 7) : PASSED_GROUP;
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(item);
        });
        return [...map.entries()];
    }, [reminders, search]);

    if (!isOpen) return null;

    const updateField = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const openNew = () => {
        setEditingId(null);
        setForm(emptyForm());
        setError('');
        setFormOpen(true);
    };

    const startEdit = (reminder) => {
        setEditingId(reminder.id);
        setError('');
        setForm({
            title: reminder.title,
            date: reminder.date,
            repeat: reminder.repeat || DEFAULT_REPEAT,
            leadDays: String(reminder.leadDays ?? DEFAULT_LEAD_DAYS),
            note: reminder.note || '',
        });
        setFormOpen(true);
    };

    const closeForm = () => {
        setFormOpen(false);
        setEditingId(null);
        setForm(emptyForm());
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title.trim()) {
            setError(t('admin.reminders.manage.titleRequired'));
            return;
        }
        if (!form.date) {
            setError(t('admin.reminders.manage.dateRequired'));
            return;
        }
        setSaving(true);
        setError('');
        try {
            const payload = {
                ...form,
                title: form.title.trim(),
                leadDays: Number(form.leadDays),
                note: form.note.trim(),
            };
            const res = await fetch(editingId ? `${REMINDERS_API}/${editingId}` : REMINDERS_API, {
                method: editingId ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error('save failed');
            const saved = await res.json();
            onChange(editingId
                ? reminders.map((r) => (r.id === saved.id ? saved : r))
                : [...reminders, saved]);
            closeForm();
        } catch {
            setError(t('admin.errors.saveFailed'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (reminder) => {
        if (!(await confirmAction(t('admin.reminders.manage.deleteConfirm'), { itemName: reminder.title || undefined }))) return;
        try {
            const res = await fetch(`${REMINDERS_API}/${reminder.id}`, {
                method: 'DELETE',
                credentials: 'include',
            });
            if (!res.ok) throw new Error('delete failed');
            onChange(reminders.filter((r) => r.id !== reminder.id));
            if (editingId === reminder.id) closeForm();
            notify(reminder.title ? t('admin.dialog.deletedNamed', { name: reminder.title }) : t('admin.dialog.deleted'));
        } catch {
            setError(t('admin.errors.saveFailed'));
        }
    };

    const groupTitle = (key) => (key === PASSED_GROUP
        ? t('admin.reminders.manage.passedGroup')
        : formatDate(key, { month: 'long', day: false }));

    return (
        <div className="admin-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={t('admin.reminders.manage.title')}>
            <div className="admin-settings-modal-card admin-recurring-modal" onClick={(e) => e.stopPropagation()}>
                <header className="admin-settings-modal-header">
                    <div>
                        <h2 className="admin-settings-modal-title">{t('admin.reminders.manage.title')}</h2>
                        <p className="admin-settings-modal-subtitle">{t('admin.reminders.manage.subtitle')}</p>
                    </div>
                    <button type="button" className="admin-settings-close-btn" onClick={onClose} aria-label={t('admin.settings.close')}>
                        &times;
                    </button>
                </header>

                <div className="admin-settings-modal-body" ref={bodyRef}>
                    {formOpen ? (
                        <form className="admin-recurring-form" onSubmit={handleSubmit}>
                            <div className="admin-recurring-form-title">
                                {editingId ? t('admin.reminders.manage.editTitle') : t('admin.reminders.manage.newTitle')}
                            </div>

                            <label className="admin-recurring-field admin-recurring-field-wide">
                                <span className="admin-settings-label">{t('admin.reminders.manage.name')}</span>
                                <input
                                    ref={nameInputRef}
                                    type="text"
                                    className="admin-settings-input"
                                    value={form.title}
                                    onChange={(e) => updateField('title', e.target.value)}
                                    placeholder={t('admin.reminders.manage.namePlaceholder')}
                                    maxLength={200}
                                />
                            </label>

                            <label className="admin-recurring-field">
                                <span className="admin-settings-label">{t('admin.reminders.manage.date')}</span>
                                <input
                                    type="date"
                                    className="admin-settings-input"
                                    value={form.date}
                                    onChange={(e) => updateField('date', e.target.value)}
                                />
                            </label>

                            <label className="admin-recurring-field">
                                <span className="admin-settings-label">{t('admin.reminders.manage.repeat')}</span>
                                <select className="admin-settings-input" value={form.repeat} onChange={(e) => updateField('repeat', e.target.value)}>
                                    {REMINDER_REPEATS.map((repeat) => (
                                        <option key={repeat} value={repeat}>{t(`admin.reminders.repeats.${repeat}`)}</option>
                                    ))}
                                </select>
                            </label>

                            <label className="admin-recurring-field">
                                <span className="admin-settings-label">{t('admin.reminders.manage.leadDays')}</span>
                                <input
                                    type="number"
                                    min="0"
                                    max="60"
                                    className="admin-settings-input"
                                    value={form.leadDays}
                                    onChange={(e) => updateField('leadDays', e.target.value)}
                                />
                            </label>

                            <label className="admin-recurring-field admin-recurring-field-wide">
                                <span className="admin-settings-label">{t('admin.reminders.manage.note')}</span>
                                <input
                                    type="text"
                                    className="admin-settings-input"
                                    value={form.note}
                                    onChange={(e) => updateField('note', e.target.value)}
                                    placeholder={t('admin.reminders.manage.optional')}
                                    maxLength={500}
                                />
                            </label>

                            <div className="admin-recurring-form-actions">
                                {error && <span className="admin-recurring-error">{error}</span>}
                                <button type="button" className="admin-settings-btn-secondary" onClick={closeForm} disabled={saving}>
                                    {t('admin.reminders.manage.cancel')}
                                </button>
                                <button type="submit" className="admin-settings-btn-primary" disabled={saving}>
                                    {saving
                                        ? t('admin.settings.saving')
                                        : editingId
                                        ? t('admin.reminders.manage.save')
                                        : t('admin.reminders.manage.add')}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="admin-recurring-toolbar">
                            <div className="admin-recurring-search">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                <input
                                    type="search"
                                    className="admin-settings-input"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder={t('admin.reminders.manage.searchPlaceholder')}
                                    aria-label={t('admin.reminders.manage.searchPlaceholder')}
                                />
                            </div>
                            <button type="button" className="admin-settings-btn-primary" onClick={openNew}>
                                {t('admin.reminders.manage.newButton')}
                            </button>
                        </div>
                    )}

                    {error && !formOpen && <p className="admin-recurring-error">{error}</p>}

                    <div className="admin-recurring-list-head">
                        {t('admin.reminders.manage.listTitle')}
                        <span>{formatNumber(reminders.length)}</span>
                    </div>

                    {reminders.length === 0 ? (
                        <p className="admin-recurring-empty">{t('admin.reminders.manage.empty')}</p>
                    ) : groups.length === 0 ? (
                        <p className="admin-recurring-empty">{t('admin.reminders.manage.noMatch')}</p>
                    ) : (
                        groups.map(([key, items]) => (
                            <section key={key} className="admin-recurring-group">
                                <h3 className="admin-recurring-group-title">{groupTitle(key)}</h3>
                                <ul className="admin-recurring-list">
                                    {items.map(({ reminder, nextKey }) => (
                                        <li key={reminder.id} className={`admin-recurring-row${editingId === reminder.id ? ' is-editing' : ''}`}>
                                            <span className="admin-recurring-row-date">
                                                {formatDate(nextKey || reminder.date, { year: false })}
                                            </span>
                                            <span className="admin-recurring-row-title" title={reminder.note || reminder.title}>
                                                {reminder.title}
                                                {reminder.note && <span className="admin-recurring-row-note">{reminder.note}</span>}
                                            </span>
                                            <span className="admin-recurring-repeat">
                                                {t(`admin.reminders.repeats.${reminder.repeat || DEFAULT_REPEAT}`)}
                                            </span>
                                            <span className="admin-recurring-row-actions">
                                                <button
                                                    type="button"
                                                    className="admin-networking-card-icon-btn"
                                                    onClick={() => startEdit(reminder)}
                                                    title={t('admin.reminders.manage.edit')}
                                                    aria-label={`${t('admin.reminders.manage.edit')}: ${reminder.title}`}
                                                >
                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <path d="M12 20h9" />
                                                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                                    </svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="admin-networking-card-icon-btn is-danger"
                                                    onClick={() => handleDelete(reminder)}
                                                    title={t('admin.reminders.manage.delete')}
                                                    aria-label={`${t('admin.reminders.manage.delete')}: ${reminder.title}`}
                                                >
                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <polyline points="3 6 5 6 21 6" />
                                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                                    </svg>
                                                </button>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default RecurringRemindersModal;
