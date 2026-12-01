import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../../../utils/ContentContext';
import {
    TODO_API,
    getDueState,
    isMasterTask,
    isScheduledForFuture,
    isRecurringChildVisible,
} from '../todo/todoUtils';
import { getFollowUpDisplay } from '../networking/followUpUtils';

const NETWORKING_API = '/api/networking/people';
const FOLLOW_UP_ORDER = { overdue: 0, today: 1, open: 2, upcoming: 3 };

const TodayReminders = () => {
    const { t, formatDate, formatNumber } = useContent();
    const [todos, setTodos] = useState([]);
    const [people, setPeople] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [completingIds, setCompletingIds] = useState(() => new Set());

    const load = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const [todoRes, peopleRes] = await Promise.all([
                fetch(TODO_API, { credentials: 'include' }),
                fetch(NETWORKING_API, { credentials: 'include' }),
            ]);
            if (!todoRes.ok || !peopleRes.ok) throw new Error('load failed');
            const todoData = await todoRes.json();
            const peopleData = await peopleRes.json();
            setTodos(Array.isArray(todoData) ? todoData : []);
            setPeople(Array.isArray(peopleData?.people) ? peopleData.people : []);
        } catch {
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // Tasks due today or overdue. Follow-up tasks synced from networking
    // (they carry a personId) are listed under follow-ups instead.
    const dueTasks = useMemo(() => {
        return todos
            .filter((todo) =>
                !todo.completed &&
                !todo.personId &&
                !isMasterTask(todo) &&
                !isScheduledForFuture(todo) &&
                isRecurringChildVisible(todo, todos)
            )
            .map((todo) => ({ todo, state: getDueState(todo) }))
            .filter(({ state }) => state === 'overdue' || state === 'today')
            .sort((a, b) => {
                if (a.state !== b.state) return a.state === 'overdue' ? -1 : 1;
                return String(a.todo.dueDate || '').localeCompare(String(b.todo.dueDate || ''));
            });
    }, [todos]);

    const followUps = useMemo(() => {
        return people
            .map((person) => ({ person, info: getFollowUpDisplay(person, t, formatDate) }))
            .filter(({ info }) => info)
            .sort((a, b) => {
                const diff = FOLLOW_UP_ORDER[a.info.state] - FOLLOW_UP_ORDER[b.info.state];
                if (diff !== 0) return diff;
                return String(a.info.dueDate || '').localeCompare(String(b.info.dueDate || ''));
            });
    }, [people, t, formatDate]);

    const completeTask = async (todo) => {
        setCompletingIds((prev) => new Set(prev).add(todo.id));
        try {
            const res = await fetch(`${TODO_API}/${todo.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ completed: true }),
            });
            if (!res.ok) throw new Error('save failed');
            setTodos((prev) => prev.map((item) => (item.id === todo.id ? { ...item, completed: true } : item)));
        } catch {
            setError(true);
        } finally {
            setCompletingIds((prev) => {
                const next = new Set(prev);
                next.delete(todo.id);
                return next;
            });
        }
    };

    const total = dueTasks.length + followUps.length;
    const overdueCount =
        dueTasks.filter(({ state }) => state === 'overdue').length +
        followUps.filter(({ info }) => info.state === 'overdue').length;

    return (
        <section className="admin-reminders-card" aria-label={t('admin.reminders.title')}>
            <header className="admin-reminders-header">
                <div className="admin-reminders-heading">
                    <span className="admin-reminders-bell" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                    </span>
                    <h2 className="admin-reminders-title">{t('admin.reminders.title')}</h2>
                    {!loading && total > 0 && (
                        <span className="admin-reminders-count">{formatNumber(total)}</span>
                    )}
                    {!loading && overdueCount > 0 && (
                        <span className="admin-reminders-overdue-pill">
                            {t('admin.reminders.overdueCount', { count: formatNumber(overdueCount) })}
                        </span>
                    )}
                </div>
            </header>

            {loading ? (
                <p className="admin-reminders-empty">{t('admin.reminders.loading')}</p>
            ) : error && total === 0 ? (
                <p className="admin-reminders-empty">
                    {t('admin.errors.loadFailed')}{' '}
                    <button type="button" className="admin-reminders-retry" onClick={load}>
                        {t('admin.events.retry')}
                    </button>
                </p>
            ) : total === 0 ? (
                <p className="admin-reminders-empty is-clear">{t('admin.reminders.allClear')}</p>
            ) : (
                <div className="admin-reminders-columns">
                    <div className="admin-reminders-group">
                        <div className="admin-reminders-group-head">
                            <Link to="/admin/todo" className="admin-reminders-group-title">{t('admin.reminders.tasks')}</Link>
                            <span className="admin-reminders-group-count">{formatNumber(dueTasks.length)}</span>
                        </div>
                        {dueTasks.length === 0 ? (
                            <p className="admin-reminders-group-empty">{t('admin.reminders.noTasks')}</p>
                        ) : (
                            <ul className="admin-reminders-list">
                                {dueTasks.map(({ todo, state }) => (
                                    <li key={todo.id} className={`admin-reminders-item is-${state}`}>
                                        <button
                                            type="button"
                                            className="admin-reminders-check"
                                            onClick={() => completeTask(todo)}
                                            disabled={completingIds.has(todo.id)}
                                            title={t('admin.reminders.markDone')}
                                            aria-label={`${t('admin.reminders.markDone')}: ${todo.title}`}
                                        >
                                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg>
                                        </button>
                                        <Link to="/admin/todo" className="admin-reminders-item-title">{todo.title}</Link>
                                        <span className={`admin-reminders-tag is-${state}`}>
                                            {state === 'overdue'
                                                ? formatDate(todo.dueDate, { month: 'short' })
                                                : t('admin.reminders.today')}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="admin-reminders-group">
                        <div className="admin-reminders-group-head">
                            <Link to="/admin/networking" className="admin-reminders-group-title">{t('admin.reminders.followUps')}</Link>
                            <span className="admin-reminders-group-count">{formatNumber(followUps.length)}</span>
                        </div>
                        {followUps.length === 0 ? (
                            <p className="admin-reminders-group-empty">{t('admin.reminders.noFollowUps')}</p>
                        ) : (
                            <ul className="admin-reminders-list">
                                {followUps.map(({ person, info }) => (
                                    <li key={person.id} className={`admin-reminders-item is-${info.state}`}>
                                        <span className="admin-reminders-dot" aria-hidden="true" />
                                        <Link to="/admin/networking" className="admin-reminders-item-title">
                                            <strong>{person.name}</strong>
                                            {info.title && info.title !== person.name && (
                                                <span className="admin-reminders-item-sub">{info.title}</span>
                                            )}
                                        </Link>
                                        <span className={`admin-reminders-tag is-${info.state}`}>
                                            {info.date || info.label}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
};

export default TodayReminders;
