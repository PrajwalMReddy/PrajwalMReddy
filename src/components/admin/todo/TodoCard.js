import React from 'react';
import {useContent} from '../../../utils/ContentContext';
import {
    formatRecurrence,
    formatTodoUrl,
    getDisplayUrl,
    getDueDateLabel,
    getDueState,
    getMasterDueState,
    getMasterTaskDateLabel,
    isMasterTask as isMasterTaskFn,
} from './todoUtils';

const URL_PATTERN = /((?:https?:\/\/|www\.)[^\s<]+)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

const linkifyText = (text) => {
    const parts = text.split(URL_PATTERN);
    return parts.map((part, idx) => {
        if (idx % 2 === 0) return part;
        const trailing = (part.match(TRAILING_PUNCTUATION) || [''])[0];
        const url = trailing ? part.slice(0, -trailing.length) : part;
        return (
            <React.Fragment key={idx}>
                <a
                    href={formatTodoUrl(url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-todo-card-description-link"
                    onClick={(e) => e.stopPropagation()}
                >
                    {url}
                </a>
                {trailing}
            </React.Fragment>
        );
    });
};

const TodoCard = ({
                      todo,
                      isMasterTask = false,
                      isRecurringTask = false,
                      draggedId,
                      dragOverId,
                      onDragStart,
                      onDragEnd,
                      onDragOver,
                      onDragLeave,
                      onDrop,
                      onToggle,
                      onEdit,
                      onDelete,
                      onChangePriority,
                      onToggleSubtask,
                      isExpanded,
                      onToggleSubtasksExpanded,
                  }) => {
    const {t, formatNumber, language} = useContent();
    const isMaster = Boolean(isMasterTask || isMasterTaskFn(todo));
    const dueState = isMaster ? getMasterDueState(todo) : getDueState(todo);
    const dueDateLabel = isMaster
        ? getMasterTaskDateLabel(todo, language, t)
        : getDueDateLabel(todo, language, formatNumber);
    const isRecurring = isRecurringTask || isMaster;
    const isRecurringInstance = Boolean((todo.recurrence && todo.recurrence !== 'none') || todo.recurrenceSeriesId);
    const isRecurringAny = Boolean(isRecurring || isRecurringInstance);

    // Tone only says whether the task is done or overdue; priority has its
    // own signal (the coloured edge), so the two never mix.
    const tone = todo.completed
        ? 'done'
        : !isRecurring && dueState === 'overdue'
            ? 'urgent'
            : 'normal';
    const priority = ['high', 'medium', 'low'].includes(todo.priority) ? todo.priority : 'medium';
    const priorityLabel = `${t('admin.todoSection.priority')}: ${t(`admin.todoSection.priorities.${priority}`)}`;

    const hasSubtasks = todo.subtasks && todo.subtasks.length > 0;
    const description = typeof todo.description === 'string' ? todo.description.trim() : '';
    const hasDescription = description.length > 0;
    const hasDetails = hasSubtasks || hasDescription;
    const hasBottomContent = Boolean(
        dueDateLabel ||
        todo.estimatedTime ||
        isRecurringAny ||
        todo.personId ||
        (Array.isArray(todo.tags) && todo.tags.length > 0) ||
        hasDetails
    );
    const detailsToggleTitle = isExpanded
        ? t('admin.todoSection.hideDetails')
        : t('admin.todoSection.showDetails');

    return (
        <div
            className={`admin-todo-card tone-${tone} priority-${priority} ${
                todo.completed ? 'complete' : ''
            } ${isRecurring ? 'is-master-task is-recurring-task' : ''} ${draggedId === todo.id ? 'dragging' : ''} ${
                dragOverId === todo.id ? 'drag-over' : ''
            }`}
            draggable
            onMouseDown={(event) => {
                const interactive = event.target.closest('input, button, select, textarea, a, label');
                event.currentTarget.draggable = !interactive;
            }}
            onDragStart={(event) => onDragStart(event, todo.id)}
            onDragEnd={onDragEnd}
            onDragOver={(event) => onDragOver(event, todo.id)}
            onDragLeave={onDragLeave}
            onDrop={(event) => onDrop(event, todo.id)}
        >
            <div className="admin-todo-card-top">
                <span
                    className={`admin-todo-card-avatar priority-${priority}`}
                    title={priorityLabel}
                    role="img"
                    aria-label={priorityLabel}
                />

                <div className="admin-todo-card-check">
                    <input
                        type="checkbox"
                        checked={todo.completed}
                        onChange={() => onToggle(todo.id, todo.completed)}
                    />
                    {hasDetails ? (
                        <span
                            className="admin-todo-card-title is-expandable"
                            role="button"
                            tabIndex={0}
                            aria-expanded={isExpanded}
                            title={detailsToggleTitle}
                            onClick={() => onToggleSubtasksExpanded(todo.id)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onToggleSubtasksExpanded(todo.id);
                                }
                            }}
                        >
                            {todo.title}
                        </span>
                    ) : (
                        <span className="admin-todo-card-title">{todo.title}</span>
                    )}
                </div>

                <button
                    type="button"
                    className="admin-todo-card-edit"
                    onClick={() => onEdit(todo)}
                    aria-label={`${t('admin.actions.edit')}: ${todo.title}`}
                    title={t('admin.actions.edit')}
                >
                    ✎
                </button>

                <button
                    type="button"
                    className="admin-todo-card-delete"
                    onClick={() => onDelete(todo)}
                    aria-label={`${t('admin.actions.delete')}: ${todo.title}`}
                    title={t('admin.actions.delete')}
                >
                    ✕
                </button>
            </div>

            {hasBottomContent && (
                <div className="admin-todo-card-bottom">
                <div className="admin-todo-card-info">
                    {(dueDateLabel || todo.estimatedTime) && (
                        <div className="admin-todo-card-primary-info">
                            {dueDateLabel && (
                                <span
                                    className={`admin-todo-card-due due-${dueState}`}
                                    title={isMaster ? `${t('admin.todoSection.repeatUntil')}: ${dueDateLabel}` : dueDateLabel}
                                >
                                    <span className="admin-todo-card-due-date">
                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                                             stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                                             strokeLinejoin="round"
                                             style={{verticalAlign: 'middle', marginRight: '3px'}}>
                                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                                            <line x1="16" y1="2" x2="16" y2="6"/>
                                            <line x1="8" y1="2" x2="8" y2="6"/>
                                            <line x1="3" y1="10" x2="21" y2="10"/>
                                        </svg>
                                        {dueDateLabel}
                                    </span>
                                </span>
                            )}

                            {todo.estimatedTime && (
                                <span className="admin-todo-card-time"
                                      title={t('admin.todoSection.estimatedTime')}>
                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                         style={{verticalAlign: 'middle', marginRight: '3px'}}>
                                        <circle cx="12" cy="12" r="10"/>
                                        <polyline points="12 6 12 12 16 14"/>
                                    </svg>
                                    {formatNumber(todo.estimatedTime)}{t('admin.todoSection.min')}
                                </span>
                            )}
                        </div>
                    )}

                    {(isRecurringAny || todo.personId || (Array.isArray(todo.tags) && todo.tags.length > 0)) && (
                        <div className="admin-todo-card-secondary-info">
                            {Boolean(todo.personId || (Array.isArray(todo.tags) && todo.tags.some((t) => String(t).toLowerCase() === 'networking'))) && (
                                <span
                                    className="admin-todo-card-recurrence admin-todo-card-sync-badge"
                                    title={t('admin.todoSection.syncedWithNetworking')}
                                >
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: 'middle', marginRight: '3px' }}>
                                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                        <circle cx="9" cy="7" r="4" />
                                        <polyline points="16 11 18 13 22 9" />
                                    </svg>
                                    {t('admin.todoSection.syncedNetworking')}
                                </span>
                            )}

                            {isRecurringAny && (
                                <span
                                    className="admin-todo-card-recurrence admin-todo-card-recurrence-icon"
                                    title={formatRecurrence(todo, t) || t('admin.todoSection.recurringTaskHint')}
                                    aria-label={formatRecurrence(todo, t) || t('admin.todoSection.recurringTaskHint')}
                                >
                                    <svg
                                        width="12"
                                        height="12"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <polyline points="17 1 21 5 17 9" />
                                        <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                                        <polyline points="7 23 3 19 7 15" />
                                        <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                                    </svg>
                                </span>
                            )}

                            {Array.isArray(todo.tags) && todo.tags
                                .filter((tag) => {
                                    const lower = String(tag || '').trim().toLowerCase();
                                    const isNet = lower === 'networking';
                                    const isName = todo.personName && lower === todo.personName.trim().toLowerCase();
                                    return !isNet && !isName;
                                })
                                .map((tag, idx) => (
                                    <span key={idx} className="admin-todo-card-recurrence admin-todo-card-tag" title={tag}>
                                        {tag}
                                    </span>
                                ))}
                        </div>
                    )}
                </div>

                {hasDetails && (
                    <button
                        type="button"
                        className={`admin-todo-card-subtasks-toggle${isExpanded ? ' is-open' : ''}`}
                        onClick={() => onToggleSubtasksExpanded(todo.id)}
                        aria-expanded={isExpanded}
                        title={detailsToggleTitle}
                    >
                        <svg
                            className="admin-todo-card-subtasks-chevron"
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <polyline points="6 9 12 15 18 9"/>
                        </svg>
                        {hasDescription && (
                            <svg
                                className="admin-todo-card-details-icon"
                                width="11"
                                height="11"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <line x1="4" y1="6" x2="20" y2="6"/>
                                <line x1="4" y1="12" x2="20" y2="12"/>
                                <line x1="4" y1="18" x2="14" y2="18"/>
                            </svg>
                        )}
                        {hasSubtasks && (
                            <span className="admin-todo-card-subtasks-count">
                                {formatNumber(todo.subtasks.filter((st) => st.completed).length)}/{formatNumber(todo.subtasks.length)}
                            </span>
                        )}
                    </button>
                )}
            </div>
            )}

            {todo.link && todo.link.trim() && (
                <div className="admin-todo-card-link-row">
                    <a
                        href={formatTodoUrl(todo.link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-todo-card-link"
                        onClick={(e) => e.stopPropagation()}
                        title={todo.link}
                    >
                        <svg
                            className="admin-todo-card-link-icon"
                            width="11"
                            height="11"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                        </svg>
                        <span className="admin-todo-card-link-text">
                            {getDisplayUrl(todo.link)}
                        </span>
                    </a>
                </div>
            )}

            {isExpanded && hasDescription && (
                <div className="admin-todo-card-description">{linkifyText(description)}</div>
            )}

            {isExpanded && hasSubtasks && (
                <div className="admin-todo-card-subtasks">
                    {todo.subtasks.map((subtask, idx) => (
                        <label key={subtask.id || idx} className="admin-todo-card-subtask">
                            <input
                                type="checkbox"
                                checked={!!subtask.completed}
                                onChange={() => onToggleSubtask(todo.id, idx)}
                            />
                            <span className={subtask.completed ? 'completed' : ''}>
                                {subtask.title}
                            </span>
                        </label>
                    ))}
                </div>
            )}
        </div>
    );
};

export default TodoCard;
