import React, { useEffect, useState } from 'react';
import { useContent } from '../../../utils/ContentContext';
import TagField from '../tags/TagField';
import { toTags } from '../../../utils/tags';
import { RECURRENCE_DAYS } from './todoUtils';
import { showAlert } from '../../../utils/adminDialog';

const TodoModal = ({ todo, isOpen, onClose, onSave, isRecurringColumn = false }) => {
    const { t, formatNumber } = useContent();
    const [draft, setDraft] = useState({});
    const [newTag, setNewTag] = useState('');
    const isMaster = Boolean(isRecurringColumn || todo?.isRecurringMaster);

    useEffect(() => {
        if (todo) {
            setDraft({
                ...todo,
                tags: Array.isArray(todo.tags) ? [...todo.tags] : [],
                link: todo.link || '',
            });
            setNewTag('');
        }
    }, [todo]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const isRecurring = Boolean(
        (draft.recurrence && draft.recurrence !== 'none') ||
        draft.recurrenceSeriesId
    );

    const handleSave = async () => {
        if (!draft.title?.trim()) {
            showAlert(t('admin.todoSection.modal.alertTitleRequired'));
            return;
        }
        await onSave({
            ...draft,
            tags: toTags([...(draft.tags || []), newTag]),
            applyToSeries: isMaster,
        });
        onClose();
    };

    const updateSubtask = (index, updates) => {
        const next = [...(draft.subtasks || [])];
        next[index] = { ...next[index], ...updates };
        setDraft({ ...draft, subtasks: next });
    };

    const addSubtask = () => {
        const next = [...(draft.subtasks || []), { id: Date.now(), title: '', completed: false }];
        setDraft({ ...draft, subtasks: next });
    };

    const removeSubtask = (index) => {
        const next = [...(draft.subtasks || [])];
        next.splice(index, 1);
        setDraft({ ...draft, subtasks: next });
    };

    return (
        <div className="admin-todo-modal-overlay" onClick={onClose}>
            <div className="admin-todo-modal-card" onClick={(e) => e.stopPropagation()}>
                <div className="admin-todo-modal-header">
                    <h3 className="admin-todo-modal-title">
                        {isMaster
                            ? t('admin.todoSection.modal.editRecurringTask')
                            : t('admin.todoSection.modal.editTask')}
                    </h3>
                    <button type="button" className="admin-todo-modal-close" onClick={onClose} aria-label={t('admin.actions.close')}>✕</button>
                </div>
                <div className="admin-todo-modal-body">
                    {isMaster && (
                        <div className="admin-todo-modal-master-notice">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '6px', flexShrink: 0 }}>
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="16" x2="12" y2="12" />
                                <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                            <span>{t('admin.todoSection.modal.seriesMasterNotice')}</span>
                        </div>
                    )}
                    <form className="admin-todo-modal-form" onSubmit={(e) => e.preventDefault()}>
                        <div className="admin-todo-modal-field">
                            <label>{t('admin.todoSection.modal.title')}</label>
                            <input
                                type="text"
                                value={draft.title || ''}
                                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                            />
                        </div>
                        <div className="admin-todo-modal-field">
                            <label>{t('admin.todoSection.modal.description')}</label>
                            <textarea
                                value={draft.description || ''}
                                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                            />
                        </div>
                        <div className="admin-todo-modal-field">
                            <label>{t('admin.todoSection.modal.link')}</label>
                            <input
                                type="url"
                                placeholder={t('admin.todoSection.modal.linkPlaceholder')}
                                value={draft.link || ''}
                                onChange={(e) => setDraft({ ...draft, link: e.target.value })}
                            />
                        </div>
                        <div className="admin-todo-modal-row">
                            <div className="admin-todo-modal-field">
                                <label>{t('admin.todoSection.modal.dueDate')}</label>
                                <input
                                    type="date"
                                    value={draft.dueDate || ''}
                                    onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                                />
                            </div>
                            <div className="admin-todo-modal-field">
                                <label>{t('admin.todoSection.modal.priority')}</label>
                                <select
                                    value={draft.priority || 'medium'}
                                    onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
                                >
                                    <option value="low">{t('admin.todoSection.priorities.low')}</option>
                                    <option value="medium">{t('admin.todoSection.priorities.medium')}</option>
                                    <option value="high">{t('admin.todoSection.priorities.high')}</option>
                                </select>
                            </div>
                        </div>
                        <div className="admin-todo-modal-row">
                            <div className="admin-todo-modal-field">
                                <label>{t('admin.todoSection.modal.estimatedTime')}</label>
                                <input
                                    type="number"
                                    value={draft.estimatedTime || ''}
                                    onChange={(e) => setDraft({ ...draft, estimatedTime: e.target.value })}
                                />
                            </div>
                            <div className="admin-todo-modal-field">
                                <label>{t('admin.todoSection.modal.recurrence')}</label>
                                <select
                                    value={draft.recurrence || 'none'}
                                    disabled={Boolean(draft.recurrenceSeriesId)}
                                    onChange={(e) => setDraft({
                                        ...draft,
                                        recurrence: e.target.value,
                                        recurrenceDays: e.target.value === 'weekly' ? (draft.recurrenceDays || []) : [],
                                    })}
                                >
                                    <option value="none">{t('admin.todoSection.modal.recurrenceOptions.none')}</option>
                                    <option value="daily">{t('admin.todoSection.modal.recurrenceOptions.daily')}</option>
                                    <option value="weekly">{t('admin.todoSection.modal.recurrenceOptions.weekly')}</option>
                                    <option value="monthly">{t('admin.todoSection.modal.recurrenceOptions.monthly')}</option>
                                </select>
                                {draft.recurrenceSeriesId && (
                                    <span className="admin-todo-field-help">{t('admin.todoSection.modal.childRecurrenceHelp')}</span>
                                )}
                            </div>
                        </div>
                        {draft.recurrence && draft.recurrence !== 'none' && !draft.recurrenceSeriesId && (
                            <div className="admin-todo-recurrence-options">
                                {draft.recurrence === 'weekly' && (
                                    <div className="admin-todo-modal-field">
                                        <label>{t('admin.todoSection.modal.repeatOnWeekdays')}</label>
                                        <div className="admin-todo-day-picker">
                                            {RECURRENCE_DAYS.map((value) => {
                                                const selected = (draft.recurrenceDays || []).includes(value);
                                                return (
                                                    <label key={value} className={`admin-todo-day-option ${selected ? 'selected' : ''}`}>
                                                        <input
                                                             type="checkbox"
                                                             checked={selected}
                                                             onChange={() => setDraft({
                                                                 ...draft,
                                                                 recurrenceDays: selected
                                                                     ? (draft.recurrenceDays || []).filter((day) => day !== value)
                                                                     : [...(draft.recurrenceDays || []), value],
                                                             })}
                                                         />
                                                        <span>{t(`admin.todoSection.modal.weekdays.${value}`)}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                <div className="admin-todo-modal-field">
                                    <label>{t('admin.todoSection.modal.repeatUntil')} <span className="admin-todo-optional">({t('admin.todoSection.modal.optional')})</span></label>
                                    <input
                                        type="date"
                                        value={draft.recurrenceUntil || ''}
                                        onChange={(e) => setDraft({ ...draft, recurrenceUntil: e.target.value })}
                                    />
                                </div>
                            </div>
                        )}
                        <div className="admin-todo-modal-field">
                            <label>{t('admin.todoSection.modal.showTaskOn')} <span className="admin-todo-optional">({t('admin.todoSection.modal.optional')})</span></label>
                            <input
                                type="date"
                                value={draft.scheduledAt ? draft.scheduledAt.slice(0, 10) : ''}
                                onChange={(e) => setDraft({ ...draft, scheduledAt: e.target.value })}
                            />
                            <span className="admin-todo-field-help">{t('admin.todoSection.modal.showTaskHelp')}</span>
                        </div>
                        <TagField tags={draft.tags} onChange={(tags) => setDraft((before) => ({ ...before, tags }))} text={newTag} onText={setNewTag} />
                        <div className="admin-todo-subtasks-section">
                            <div className="admin-todo-subtasks-header">
                                <div>
                                    <h4>{t('admin.todoSection.modal.subtasks')}</h4>
                                    <span>{formatNumber((draft.subtasks || []).length)} {t('admin.messages.items')}</span>
                                </div>
                                <button type="button" className="admin-todo-subtask-add" onClick={addSubtask}>
                                    {t('admin.todoSection.modal.addSubtask')}
                                </button>
                            </div>
                            {(draft.subtasks || []).length === 0 ? (
                                <p className="admin-todo-subtasks-empty">{t('admin.todoSection.modal.breakIntoSteps')}</p>
                            ) : (
                                <div className="admin-todo-subtask-list">
                                    {(draft.subtasks || []).map((st, i) => (
                                        <div key={st.id || i} className="admin-todo-subtask-row">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(st.completed)}
                                                onChange={(e) => updateSubtask(i, { completed: e.target.checked })}
                                                aria-label={t('admin.ui.todoModal.completeSubtask', { p0: formatNumber(i + 1) })}
                                            />
                                            <input
                                                type="text"
                                                value={st.title || ''}
                                                onChange={(e) => updateSubtask(i, { title: e.target.value })}
                                                placeholder={t('admin.todoSection.modal.subtaskPlaceholder')}
                                                aria-label={t('admin.ui.todoModal.subtask', { p0: formatNumber(i + 1) })}
                                            />
                                            <button
                                                type="button"
                                                className="admin-todo-subtask-remove"
                                                onClick={() => removeSubtask(i)}
                                                aria-label={t('admin.ui.todoModal.removeSubtask', { p0: formatNumber(i + 1) })}
                                                title={t('admin.ui.todoModal.removeSubtask2')}
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </form>
                </div>
                <div className="admin-todo-modal-footer">
                    <button className="admin-todo-modal-btn admin-todo-modal-btn-cancel" onClick={onClose}>
                        {t('admin.todoSection.modal.cancel')}
                    </button>
                    <button className="admin-todo-modal-btn admin-todo-modal-btn-save" onClick={handleSave}>
                        {t('admin.todoSection.modal.saveChanges')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TodoModal;
