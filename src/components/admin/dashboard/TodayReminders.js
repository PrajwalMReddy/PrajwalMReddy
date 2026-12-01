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
import { formatCurrency } from '../../../utils/budgetApi';
import { REMINDERS_API, getDueReminders } from './reminderUtils';
import RecurringRemindersModal from './RecurringRemindersModal';

const NETWORKING_API = '/api/networking/people';
const BUDGET_STATS_API = '/api/budget/stats';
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

    const load = useCallback(async () => {
        setLoading(true);
        setFailed(false);
        const results = await Promise.allSettled([
            fetchJson(TODO_API),
            fetchJson(NETWORKING_API),
            fetchJson(BUDGET_STATS_API),
            fetchJson(REMINDERS_API),
        ]);
        const [todos, people, budget, reminders] = results;
        setData({
            todos: todos.status === 'fulfilled' && Array.isArray(todos.value) ? todos.value : [],
            people: people.status === 'fulfilled' && Array.isArray(people.value?.people) ? people.value.people : [],
            budget: budget.status === 'fulfilled' ? budget.value : null,
            reminders: reminders.status === 'fulfilled' && Array.isArray(reminders.value) ? reminders.value : [],
        });
        setFailed(results.some((r) => r.status === 'rejected'));
        setLoading(false);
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

    const overdueTaskCount = tasks.filter(({ state }) => state === 'overdue').length;
    const overdueCount =
        overdueTaskCount +
        followUps.filter(({ info }) => info.state === 'overdue').length +
        budgetAlerts.filter(({ state }) => state === 'overdue').length;
    const total = tasks.length + followUps.length + recurring.length + coldContacts.length + budgetAlerts.length;

    const whenLabel = (daysUntil) => {
        if (daysUntil === 0) return t('admin.reminders.today');
        if (daysUntil === 1) return t('admin.reminders.tomorrow');
        return t('admin.reminders.inDays', { days: formatNumber(daysUntil) });
    };
    const hiddenCold = Math.max(0, coldContacts.length - COLD_LIST_LIMIT);

    // `to` is a route, or a function to call instead (the recurring section opens the manager)
    const renderTarget = (to, className, children) => (typeof to === 'function' ? (
        <button type="button" className={`${className} is-button`} onClick={to}>{children}</button>
    ) : (
        <Link to={to} className={className}>{children}</Link>
    ));

    const renderSection = (key, title, to, count, children) => (
        <section className="admin-reminders-section" key={key}>
            <div className="admin-reminders-section-head">
                {renderTarget(to, 'admin-reminders-section-title', title)}
                <span className="admin-reminders-section-count">{formatNumber(count)}</span>
            </div>
            <ul className="admin-reminders-list">{children}</ul>
        </section>
    );

    const renderItem = ({ key, state, to, title, sub, tag }) => (
        <li key={key} className={`admin-reminders-item is-${state}`}>
            <span className="admin-reminders-dot" aria-hidden="true" />
            {renderTarget(to, 'admin-reminders-item-body', (
                <>
                    <span className="admin-reminders-item-title">{title}</span>
                    {sub && <span className="admin-reminders-item-sub">{sub}</span>}
                </>
            ))}
            {tag && <span className={`admin-reminders-tag is-${state}`}>{tag}</span>}
        </li>
    );

    const openManage = () => setManageOpen(true);

    return (
        <article className="briefing-memo-document admin-reminders-card" aria-label={t('admin.reminders.title')}>
            <header className="memo-masthead" style={{ marginBottom: '1.25rem', paddingBottom: '0.75rem' }}>
                <div className="memo-header-top" style={{ marginBottom: 0, alignItems: 'center' }}>
                    <div className="admin-reminders-heading">
                        <h2 className="memo-title" style={{ fontSize: '1.4rem', margin: 0 }}>
                            {t('admin.reminders.title')}
                        </h2>
                        {!loading && total > 0 && (
                            <span className="admin-reminders-count">{formatNumber(total)}</span>
                        )}
                        {!loading && overdueCount > 0 && (
                            <span className="admin-reminders-overdue-pill">
                                {t('admin.reminders.overdueCount', { count: formatNumber(overdueCount) })}
                            </span>
                        )}
                    </div>
                    <div className="memo-actions" style={{ gap: '0.5rem', alignItems: 'center' }}>
                        <button
                            type="button"
                            className="admin-events-outlook-link admin-reminders-manage-btn"
                            onClick={openManage}
                            title={t('admin.reminders.manage.title')}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="17 1 21 5 17 9" />
                                <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                                <polyline points="7 23 3 19 7 15" />
                                <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                            </svg>
                            <span>{t('admin.reminders.manage.button')}</span>
                        </button>
                    </div>
                </div>
            </header>

            {loading ? (
                <p className="admin-reminders-empty">{t('admin.reminders.loading')}</p>
            ) : (
                <>
                    {total === 0 && !failed && (
                        <p className="admin-reminders-empty is-clear">{t('admin.reminders.allClear')}</p>
                    )}

                    {tasks.length > 0 && (
                        <section className="admin-reminders-section">
                            <div className="admin-reminders-section-head">
                                <Link to="/admin/todo" className="admin-reminders-section-title">{t('admin.reminders.tasks')}</Link>
                            </div>
                            <ul className="admin-reminders-list">
                                <li className={`admin-reminders-item is-${overdueTaskCount > 0 ? 'overdue' : 'today'}`}>
                                    <span className="admin-reminders-dot" aria-hidden="true" />
                                    <Link to="/admin/todo" className="admin-reminders-item-body">
                                        <span className="admin-reminders-item-title">
                                            {t(tasks.length === 1 ? 'admin.reminders.taskSummaryOne' : 'admin.reminders.taskSummary', {
                                                count: formatNumber(tasks.length),
                                            })}
                                        </span>
                                    </Link>
                                    {overdueTaskCount > 0 && (
                                        <span className="admin-reminders-tag is-overdue">
                                            {t('admin.reminders.overdueCount', { count: formatNumber(overdueTaskCount) })}
                                        </span>
                                    )}
                                    {tasks.length - overdueTaskCount > 0 && (
                                        <span className="admin-reminders-tag is-today">
                                            {t('admin.reminders.todayCount', { count: formatNumber(tasks.length - overdueTaskCount) })}
                                        </span>
                                    )}
                                </li>
                            </ul>
                        </section>
                    )}

                    {followUps.length > 0 && renderSection('followups', t('admin.reminders.followUps'), '/admin/networking', followUps.length,
                        followUps.map(({ person, info }) => renderItem({
                            key: `follow-${person.id}`,
                            state: info.state,
                            to: '/admin/networking',
                            title: person.name,
                            sub: info.title && info.title !== person.name ? info.title : '',
                            tag: info.date || info.label,
                        }))
                    )}

                    {recurring.length > 0 && renderSection('recurring', t('admin.reminders.recurring'), openManage, recurring.length,
                        recurring.map(({ reminder, nextDate, daysUntil }) => renderItem({
                            key: `recurring-${reminder.id}`,
                            state: daysUntil === 0 ? 'today' : 'open',
                            to: openManage,
                            title: reminder.title,
                            sub: [
                                t(`admin.reminders.types.${reminder.type}`),
                                reminder.amount !== null && reminder.amount !== undefined ? money(reminder.amount) : '',
                                formatDate(nextDate),
                            ].filter(Boolean).join(' · '),
                            tag: whenLabel(daysUntil),
                        }))
                    )}

                    {budgetAlerts.length > 0 && renderSection('budget', t('admin.reminders.budget'), '/admin/budget', budgetAlerts.length,
                        budgetAlerts.map((alert) => renderItem({
                            key: `budget-${alert.key}`,
                            state: alert.state,
                            to: '/admin/budget',
                            title: alert.label,
                            sub: t('admin.reminders.budgetSpent', {
                                spent: money(alert.spent),
                                budget: money(alert.budgeted),
                            }),
                            tag: `${formatNumber(alert.percent)}%`,
                        }))
                    )}

                    {coldContacts.length > 0 && renderSection('cold', t('admin.reminders.coldContacts'), '/admin/networking', coldContacts.length,
                        <>
                            {coldContacts.slice(0, COLD_LIST_LIMIT).map(({ person, days }) => renderItem({
                                key: `cold-${person.id}`,
                                state: 'cold',
                                to: '/admin/networking',
                                title: person.name,
                                sub: person.lastInteractionAt
                                    ? t('admin.reminders.lastContacted', { date: formatDate(person.lastInteractionAt) })
                                    : t('admin.reminders.neverContacted'),
                                tag: t('admin.reminders.daysAgo', { days: formatNumber(days) }),
                            }))}
                            {hiddenCold > 0 && (
                                <li className="admin-reminders-more">
                                    <Link to="/admin/networking">
                                        {t('admin.reminders.moreCount', { count: formatNumber(hiddenCold) })}
                                    </Link>
                                </li>
                            )}
                        </>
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
