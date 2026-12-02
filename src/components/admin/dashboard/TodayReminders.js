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
import { getFollowUpDisplay, getTodayString } from '../networking/followUpUtils';
import { formatCurrency } from '../../../utils/budgetApi';
import { REMINDERS_API, getDueReminders } from './reminderUtils';
import RecurringRemindersModal from './RecurringRemindersModal';

const NETWORKING_API = '/api/networking/people';
const BUDGET_STATS_API = '/api/budget/stats';
const NOTIFICATION_READS_API = '/api/notifications/read';
const SHOW_READ_KEY = 'admin_notifications_show_read';
const DAY_MS = 24 * 60 * 60 * 1000;

// A contact goes cold after this many days without contact and no follow-up set.
const COLD_AFTER_DAYS = 120;
const COLD_LIST_LIMIT = 10;
// Budget alert once spending reaches this share of the budget.
const BUDGET_WARN_RATIO = 0.85;

const FOLLOW_UP_ORDER = { overdue: 0, today: 1, open: 2, upcoming: 3 };

async function fetchJson(url) {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(`load failed: ${url}`);
    return res.json();
}

const TodayReminders = () => {
    const { t, formatDate, formatNumber } = useContent();
    const [data, setData] = useState({ todos: [], people: [], budget: null, reminders: [] });
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [manageOpen, setManageOpen] = useState(false);
    const [readKeys, setReadKeys] = useState(() => new Set());
    const [showRead, setShowRead] = useState(() => {
        try {
            return localStorage.getItem(SHOW_READ_KEY) === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(SHOW_READ_KEY, String(showRead));
        } catch {
            // Storage unavailable (private mode); the choice just won't persist
        }
    }, [showRead]);

    const load = useCallback(async () => {
        setLoading(true);
        setFailed(false);
        const results = await Promise.allSettled([
            fetchJson(TODO_API),
            fetchJson(NETWORKING_API),
            fetchJson(BUDGET_STATS_API),
            fetchJson(REMINDERS_API),
            fetchJson(NOTIFICATION_READS_API),
        ]);
        const [todos, people, budget, reminders, reads] = results;
        setData({
            todos: todos.status === 'fulfilled' && Array.isArray(todos.value) ? todos.value : [],
            people: people.status === 'fulfilled' && Array.isArray(people.value?.people) ? people.value.people : [],
            budget: budget.status === 'fulfilled' ? budget.value : null,
            reminders: reminders.status === 'fulfilled' && Array.isArray(reminders.value) ? reminders.value : [],
        });
        if (reads.status === 'fulfilled' && Array.isArray(reads.value)) {
            setReadKeys(new Set(reads.value));
        }
        setFailed(results.some((r) => r.status === 'rejected'));
        setLoading(false);
    }, []);

    // Optimistic: update the list straight away, put it back if saving fails
    const setRead = useCallback(async (key, read) => {
        const apply = (value) => setReadKeys((prev) => {
            const next = new Set(prev);
            if (value) next.add(key); else next.delete(key);
            return next;
        });
        apply(read);
        try {
            const res = await fetch(NOTIFICATION_READS_API, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ key, read }),
            });
            if (!res.ok) throw new Error('save failed');
        } catch {
            apply(!read);
            setFailed(true);
        }
    }, []);

    const setReminders = useCallback((reminders) => {
        setData((prev) => ({ ...prev, reminders }));
    }, []);

    const closeManage = useCallback(() => setManageOpen(false), []);

    // Birthdays, bills and other repeating reminders inside their warning window
    const recurring = useMemo(() => getDueReminders(data.reminders), [data.reminders]);

    useEffect(() => {
        load();
    }, [load]);

    // Tasks due today or overdue. Follow-up tasks synced from networking
    // (they carry a personId) are listed under follow-ups instead.
    const tasks = useMemo(() => {
        const { todos } = data;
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
    }, [data]);

    const followUps = useMemo(() => {
        return data.people
            .map((person) => ({ person, info: getFollowUpDisplay(person, t, formatDate) }))
            .filter(({ info }) => info)
            .sort((a, b) => {
                const diff = FOLLOW_UP_ORDER[a.info.state] - FOLLOW_UP_ORDER[b.info.state];
                if (diff !== 0) return diff;
                return String(a.info.dueDate || '').localeCompare(String(b.info.dueDate || ''));
            });
    }, [data, t, formatDate]);

    // Contacts with no follow-up planned that haven't been contacted in a while
    const coldContacts = useMemo(() => {
        const now = Date.now();
        return data.people
            .filter((person) => {
                const status = person.followUpStatus;
                return status !== 'pending' && !getFollowUpDisplay(person, t, formatDate);
            })
            .map((person) => {
                const since = person.lastInteractionAt || person.createdAt;
                const time = since ? new Date(since).getTime() : NaN;
                const days = Number.isNaN(time) ? null : Math.floor((now - time) / DAY_MS);
                return { person, days };
            })
            .filter(({ days }) => days !== null && days >= COLD_AFTER_DAYS)
            .sort((a, b) => b.days - a.days);
    }, [data, t, formatDate]);

    const budgetAlerts = useMemo(() => {
        const { budget } = data;
        if (!budget) return [];
        const checks = [
            {
                key: 'month',
                label: t('admin.reminders.budgetMonth'),
                budgeted: Number(budget.budget?.thisMonthBudgeted) || 0,
                spent: Number(budget.budget?.thisMonthSpending) || 0,
            },
            {
                key: 'ayana',
                label: t('admin.reminders.budgetAyana'),
                budgeted: Number(budget.ayana?.thisAyanaBudgeted) || 0,
                spent: Number(budget.ayana?.thisAyanaSpending) || 0,
            },
        ];
        return checks
            .filter(({ budgeted, spent }) => budgeted > 0 && spent >= budgeted * BUDGET_WARN_RATIO)
            .map((check) => ({
                ...check,
                state: check.spent > check.budgeted ? 'overdue' : 'today',
                percent: Math.round((check.spent / check.budgeted) * 100),
            }));
    }, [data, t]);

    const money = (value) => formatNumber(formatCurrency(value));

    const whenLabel = (daysUntil) => {
        if (daysUntil === 0) return t('admin.reminders.today');
        if (daysUntil === 1) return t('admin.reminders.tomorrow');
        return t('admin.reminders.inDays', { days: formatNumber(daysUntil) });
    };

    const openManage = () => setManageOpen(true);

    // Each notification's read key describes what it is currently saying, so it
    // comes back once that changes (new state, next occurrence, a new day...).
    const todayKey = getTodayString();
    const overdueTaskCount = tasks.filter(({ state }) => state === 'overdue').length;
    const todayTaskCount = tasks.length - overdueTaskCount;

    const sections = [
        {
            key: 'tasks',
            title: t('admin.reminders.tasks'),
            to: '/admin/todo',
            hideCount: true,
            items: tasks.length === 0 ? [] : [{
                readKey: `tasks:${todayKey}:${overdueTaskCount}:${todayTaskCount}`,
                to: '/admin/todo',
                title: t(tasks.length === 1 ? 'admin.reminders.taskSummaryOne' : 'admin.reminders.taskSummary', {
                    count: formatNumber(tasks.length),
                }),
                tags: [
                    overdueTaskCount > 0 && { state: 'overdue', text: t('admin.reminders.overdueCount', { count: formatNumber(overdueTaskCount) }) },
                    todayTaskCount > 0 && { state: 'today', text: t('admin.reminders.todayCount', { count: formatNumber(todayTaskCount) }) },
                ].filter(Boolean),
            }],
        },
        {
            key: 'followups',
            title: t('admin.reminders.followUps'),
            to: '/admin/networking',
            items: followUps.map(({ person, info }) => ({
                readKey: `followup:${person.id}:${info.state}:${info.dueDate || ''}:${info.title || ''}`,
                to: '/admin/networking',
                title: person.name,
                sub: info.title && info.title !== person.name ? info.title : '',
                tags: [{ state: info.state, text: info.date || info.label }],
            })),
        },
        {
            key: 'recurring',
            title: t('admin.reminders.recurring'),
            to: openManage,
            items: recurring.map(({ reminder, nextDate, daysUntil }) => ({
                readKey: `reminder:${reminder.id}:${nextDate}`,
                to: openManage,
                title: reminder.title,
                sub: [reminder.note || '', formatDate(nextDate)].filter(Boolean).join(' · '),
                tags: [{ state: daysUntil === 0 ? 'today' : 'open', text: whenLabel(daysUntil) }],
            })),
        },
        {
            key: 'budget',
            title: t('admin.reminders.budget'),
            to: '/admin/budget',
            items: budgetAlerts.map((alert) => ({
                readKey: `budget:${alert.key}:${alert.state}:${alert.key === 'month' ? todayKey.slice(0, 7) : alert.budgeted}`,
                to: '/admin/budget',
                title: alert.label,
                sub: t('admin.reminders.budgetSpent', { spent: money(alert.spent), budget: money(alert.budgeted) }),
                tags: [{ state: alert.state, text: `${formatNumber(alert.percent)}%` }],
            })),
        },
        {
            key: 'cold',
            title: t('admin.reminders.coldContacts'),
            to: '/admin/networking',
            limit: COLD_LIST_LIMIT,
            items: coldContacts.map(({ person, days }) => ({
                readKey: `cold:${person.id}:${person.lastInteractionAt || person.createdAt || ''}`,
                to: '/admin/networking',
                title: person.name,
                sub: person.lastInteractionAt
                    ? t('admin.reminders.lastContacted', { date: formatDate(person.lastInteractionAt) })
                    : t('admin.reminders.neverContacted'),
                tags: [{ state: 'cold', text: t('admin.reminders.daysAgo', { days: formatNumber(days) }) }],
            })),
        },
    ].map((section) => {
        const items = section.items.map((item) => ({ ...item, isRead: readKeys.has(item.readKey) }));
        const unread = items.filter((item) => !item.isRead);
        return { ...section, items, unread, visible: showRead ? items : unread };
    });

    const unreadTotal = sections.reduce((sum, s) => sum + (s.key === 'tasks' ? (s.unread.length ? tasks.length : 0) : s.unread.length), 0);
    const readTotal = sections.reduce((sum, s) => sum + (s.items.length - s.unread.length), 0);

    // `to` is a route, or a function to call instead (the recurring section opens the manager)
    const renderTarget = (to, className, children) => (typeof to === 'function' ? (
        <button type="button" className={`${className} is-button`} onClick={to}>{children}</button>
    ) : (
        <Link to={to} className={className}>{children}</Link>
    ));

    const renderItem = (item) => (
        <li key={item.readKey} className={`admin-reminders-item${item.isRead ? ' is-read' : ''}`}>
            <button
                type="button"
                className={`admin-reminders-check${item.isRead ? ' is-checked' : ''}`}
                onClick={() => setRead(item.readKey, !item.isRead)}
                title={item.isRead ? t('admin.reminders.markUnread') : t('admin.reminders.markRead')}
                aria-label={`${item.isRead ? t('admin.reminders.markUnread') : t('admin.reminders.markRead')}: ${item.title}`}
                aria-pressed={item.isRead}
            >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                </svg>
            </button>
            {renderTarget(item.to, 'admin-reminders-item-body', (
                <>
                    <span className="admin-reminders-item-title">{item.title}</span>
                    {item.sub && <span className="admin-reminders-item-sub">{item.sub}</span>}
                </>
            ))}
            {item.tags.map((tag) => (
                <span key={tag.text} className={`admin-reminders-tag is-${tag.state}`}>{tag.text}</span>
            ))}
        </li>
    );

    const renderSection = (section) => {
        if (section.visible.length === 0) return null;
        const shown = section.limit ? section.visible.slice(0, section.limit) : section.visible;
        const hidden = section.visible.length - shown.length;
        return (
            <section className="admin-reminders-section" key={section.key}>
                <div className="admin-reminders-section-head">
                    {renderTarget(section.to, 'admin-reminders-section-title', section.title)}
                    {!section.hideCount && (
                        <span className="admin-reminders-section-count">{formatNumber(section.unread.length)}</span>
                    )}
                </div>
                <ul className="admin-reminders-list">
                    {shown.map(renderItem)}
                    {hidden > 0 && (
                        <li className="admin-reminders-more">
                            {renderTarget(section.to, 'admin-reminders-more-link', t('admin.reminders.moreCount', { count: formatNumber(hidden) }))}
                        </li>
                    )}
                </ul>
            </section>
        );
    };

    return (
        <article className="briefing-memo-document admin-reminders-card" aria-label={t('admin.reminders.title')}>
            <header className="memo-masthead" style={{ marginBottom: '1.25rem', paddingBottom: '0.75rem' }}>
                <div className="memo-header-top" style={{ marginBottom: 0, alignItems: 'center' }}>
                    <div className="admin-reminders-heading">
                        <h2 className="memo-title" style={{ fontSize: '1.4rem', margin: 0 }}>
                            {t('admin.reminders.title')}
                        </h2>
                        {!loading && unreadTotal > 0 && (
                            <span className="admin-reminders-count">{formatNumber(unreadTotal)}</span>
                        )}
                    </div>
                    <div className="memo-actions" style={{ gap: '0.5rem', alignItems: 'center' }}>
                        <button
                            type="button"
                            className="admin-events-outlook-link admin-reminders-manage-btn"
                            onClick={openManage}
                            title={t('admin.reminders.manage.title')}
                        >
                            {t('admin.reminders.manage.button')}
                        </button>
                    </div>
                </div>
            </header>

            {loading ? (
                <p className="admin-reminders-empty">{t('admin.reminders.loading')}</p>
            ) : (
                <>
                    {sections.every((section) => section.visible.length === 0) && !failed && (
                        <p className="admin-reminders-empty is-clear">{t('admin.reminders.allClear')}</p>
                    )}

                    {sections.map(renderSection)}

                    {readTotal > 0 && (
                        <button
                            type="button"
                            className="admin-reminders-show-read"
                            onClick={() => setShowRead((prev) => !prev)}
                            aria-pressed={showRead}
                        >
                            {showRead
                                ? t('admin.reminders.hideRead')
                                : t('admin.reminders.showRead', { count: formatNumber(readTotal) })}
                        </button>
                    )}

                    {failed && (
                        <p className="admin-reminders-empty">
                            {t('admin.reminders.partialError')}{' '}
                            <button type="button" className="admin-reminders-retry" onClick={load}>
                                {t('admin.events.retry')}
                            </button>
                        </p>
                    )}
                </>
            )}

            <RecurringRemindersModal
                isOpen={manageOpen}
                onClose={closeManage}
                reminders={data.reminders}
                onChange={setReminders}
            />
        </article>
    );
};

export default TodayReminders;
