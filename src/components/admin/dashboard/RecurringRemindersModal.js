import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import { formatCurrency } from '../../../utils/budgetApi';
import {
    REMINDERS_API,
    REMINDER_TYPES,
    REMINDER_REPEATS,
    DEFAULT_LEAD_DAYS,
    getNextOccurrenceKey,
} from './reminderUtils';

const emptyForm = () => ({
    title: '',
    type: 'birthday',
    date: '',
    repeat: 'yearly',
    leadDays: String(DEFAULT_LEAD_DAYS.birthday),
    amount: '',
});

const RecurringRemindersModal = ({ isOpen, onClose, reminders, onChange }) => {
    const { t, formatDate, formatNumber } = useContent();
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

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
            setEditingId(null);
            setError('');
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const updateField = (field, value) => {
        setForm((prev) => {
            const next = { ...prev, [field]: value };
            // Switching type picks that type's usual repeat and warning window,
            // unless the user already changed them.
            if (field === 'type') {
                if (prev.repeat === (prev.type === 'birthday' ? 'yearly' : 'monthly')) {
                    next.repeat = value === 'birthday' ? 'yearly' : 'monthly';
                }
                if (prev.leadDays === String(DEFAULT_LEAD_DAYS[prev.type])) {
                    next.leadDays = String(DEFAULT_LEAD_DAYS[value]);
                }
            }
            return next;
        });
    };

    const startEdit = (reminder) => {
        setEditingId(reminder.id);
        setError('');
        setForm({
            title: reminder.title,
            type: reminder.type,
            date: reminder.date,
            repeat: reminder.repeat,
            leadDays: String(reminder.leadDays ?? DEFAULT_LEAD_DAYS[reminder.type]),
            amount: reminder.amount !== null && reminder.amount !== undefined ? String(reminder.amount) : '',
        });
    };

    const cancelEdit = () => {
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
                amount: form.type === 'bill' && form.amount !== '' ? Number(form.amount) : null,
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
            setEditingId(null);
            setForm(emptyForm());
        } catch {
            setError(t('admin.errors.saveFailed'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (reminder) => {
        if (!window.confirm(t('admin.reminders.manage.deleteConfirm', { title: reminder.title }))) return;
        try {
            const res = await fetch(`${REMINDERS_API}/${reminder.id}`, {
                method: 'DELETE',
                credentials: 'include',
            });
            if (!res.ok) throw new Error('delete failed');
            onChange(reminders.filter((r) => r.id !== reminder.id));
            if (editingId === reminder.id) cancelEdit();
        } catch {
            setError(t('admin.errors.saveFailed'));
        }
    };

    const sorted = [...reminders].sort((a, b) =>
        String(getNextOccurrenceKey(a) || '').localeCompare(String(getNextOccurrenceKey(b) || ''))
    );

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

                <div className="admin-settings-modal-body">
                    <form className="admin-recurring-form" onSubmit={handleSubmit}>
                        <label className="admin-recurring-field admin-recurring-field-wide">
                            <span className="admin-settings-label">{t('admin.reminders.manage.name')}</span>
                            <input
                                type="text"
                                className="admin-settings-input"
                                value={form.title}
                                onChange={(e) => updateField('title', e.target.value)}
                                placeholder={t('admin.reminders.manage.namePlaceholder')}
                                maxLength={200}
                            />
                        </label>

                        <label className="admin-recurring-field">
                            <span className="admin-settings-label">{t('admin.reminders.manage.type')}</span>
                            <select className="admin-settings-input" value={form.type} onChange={(e) => updateField('type', e.target.value)}>
                                {REMINDER_TYPES.map((type) => (
                                    <option key={type} value={type}>{t(`admin.reminders.types.${type}`)}</option>
                                ))}
                            </select>
                        </label>

                        <label className="admin-recurring-field">
                            <span className="admin-settings-label">
                                {form.type === 'birthday' ? t('admin.reminders.manage.birthDate') : t('admin.reminders.manage.date')}
                            </span>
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

                        {form.type === 'bill' && (
                            <label className="admin-recurring-field">
                                <span className="admin-settings-label">{t('admin.reminders.manage.amount')}</span>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className="admin-settings-input"
                                    value={form.amount}
                                    onChange={(e) => updateField('amount', e.target.value)}
                                />
                            </label>
                        )}

                        <div className="admin-recurring-form-actions">
                            {error && <span className="admin-recurring-error">{error}</span>}
                            {editingId && (
                                <button type="button" className="admin-settings-btn-secondary" onClick={cancelEdit} disabled={saving}>
                                    {t('admin.reminders.manage.cancel')}
                                </button>
                            )}
                            <button type="submit" className="admin-settings-btn-primary" disabled={saving}>
                                {saving
                                    ? t('admin.settings.saving')
                                    : editingId
                                    ? t('admin.reminders.manage.save')
                                    : t('admin.reminders.manage.add')}
                            </button>
                        </div>
                    </form>

                    <div className="admin-recurring-list-head">
                        {t('admin.reminders.manage.listTitle')}
                        <span>{formatNumber(reminders.length)}</span>
                    </div>
                    {sorted.length === 0 ? (
                        <p className="admin-recurring-empty">{t('admin.reminders.manage.empty')}</p>
                    ) : (
                        <ul className="admin-recurring-list">
                            {sorted.map((reminder) => {
                                const nextKey = getNextOccurrenceKey(reminder);
                                return (
                                    <li key={reminder.id} className={`admin-recurring-row${editingId === reminder.id ? ' is-editing' : ''}`}>
                                        <span className={`admin-recurring-type is-${reminder.type}`}>
                                            {t(`admin.reminders.types.${reminder.type}`)}
                                        </span>
                                        <div className="admin-recurring-row-body">
                                            <span className="admin-recurring-row-title">{reminder.title}</span>
                                            <span className="admin-recurring-row-sub">
                                                {t(`admin.reminders.repeats.${reminder.repeat}`)}
                                                {reminder.amount !== null && reminder.amount !== undefined && ` · ${formatNumber(formatCurrency(reminder.amount))}`}
                                                {nextKey && ` · ${t('admin.reminders.manage.next', { date: formatDate(nextKey) })}`}
                                            </span>
                                        </div>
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
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RecurringRemindersModal;
