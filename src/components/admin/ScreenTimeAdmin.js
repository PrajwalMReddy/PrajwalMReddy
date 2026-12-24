import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from './AdminLayout';
import { useContent } from '../../utils/ContentContext';
import { confirmAction, notify } from '../../utils/adminDialog';
import {
    deleteScreenTime, loadScreenTime, saveScreenTimeSettings, sendUsageRules, syncUsage,
} from '../../utils/screenTimeApi';
import { screenTimeInsights } from '../../utils/screenTimeInsights';
import { KINDS, keyOf, summarize } from '../../../lib/screenTime';
import '../../admin-screen-time.css';

const PERIODS = { day: 1, week: 7, month: 30 };
const FIRST_ROWS = 12;

const dayKey = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const addDays = (date, count) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);

/** How often each limited app or site went over its limit, by day. */
const countOverLimit = (days, items) => {
    const limited = items.filter((item) => item.limit);
    const perDay = new Map();
    days.forEach(({ day, entries }) => entries.forEach((entry) => {
        const id = `${day} ${keyOf(entry)}`;
        perDay.set(id, (perDay.get(id) || 0) + Object.values(entry.hours).reduce((a, b) => a + b, 0));
    }));
    const dates = [...new Set(days.map(({ day }) => day))];
    return limited
        .map((item) => ({ item, count: dates.filter((day) => perDay.get(`${day} ${item.key}`) > item.limit * 60).length }))
        .filter(({ count }) => count);
};

const ScreenTimeAdmin = () => {
    const { t, formatNumber, formatDate, formatTime } = useContent();
    const [period, setPeriod] = useState('week');
    const [last, setLast] = useState(() => addDays(new Date(), 0)); // the period's last day
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState(false);
    const [showAll, setShowAll] = useState(false);

    const length = PERIODS[period];
    const from = dayKey(addDays(last, 1 - length));
    const to = dayKey(last);
    const isCurrent = to >= dayKey(new Date());

    const load = useCallback(async () => {
        setFailed(false);
        try {
            // In the desktop app, what it recorded in the last minutes counts too
            await syncUsage().catch(() => {});
            // With the period before it, to compare
            setData(await loadScreenTime(dayKey(addDays(last, 1 - 2 * length)), to));
        } catch (error) {
            console.error('Screen time failed to load:', error);
            setFailed(true);
        }
    }, [last, length, to]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        const onVisible = () => document.visibilityState === 'visible' && load();
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [load]);

    const view = useMemo(() => {
        if (!data) return null;
        const { items } = data.settings;
        const nowList = data.days.filter(({ day }) => day >= from && day <= to);
        const beforeList = data.days.filter(({ day }) => day < from);
        const now = summarize(nowList, items);
        const before = summarize(beforeList, items);
        const nowDays = Object.keys(now.perDay).length;
        // Today is not over yet, so on its own it can't be compared with a whole day
        const beforeDays = period === 'day' && isCurrent ? 0 : Object.keys(before.perDay).length;
        const overLimit = countOverLimit(nowList, now.items);
        return { now, before, nowDays, beforeDays, insights: screenTimeInsights({ now, nowDays, before, beforeDays, overLimit }) };
    }, [data, from, to, period, isCurrent]);

    const words = (key, values = {}) =>
        Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), t(`admin.screenTime.${key}`));

    const duration = (seconds) => {
        const minutes = Math.round(seconds / 60);
        if (!minutes) return words(seconds > 0 ? 'lessThanMinute' : 'minutes', { m: formatNumber(0) });
        const values = { h: formatNumber(Math.floor(minutes / 60)), m: formatNumber(minutes % 60) };
        if (minutes < 60) return words('minutes', values);
        return words(minutes % 60 ? 'hoursMinutes' : 'hours', values);
    };
    const percent = (part, whole) => `${formatNumber(whole ? Math.round((part / whole) * 100) : 0)}%`;
    const shortDate = (key) => formatDate(key, { year: false });
    const hourLabel = (hour) => formatTime(hour, { minutes: false });

    const save = async (change, undoTo = data.settings) => {
        // Shown at once, put back if saving fails
        if (change.item) {
            const old = undoTo.items.find((item) => item.key === change.item.key);
            const items = [...undoTo.items.filter((item) => item.key !== change.item.key), { ...old, ...change.item }];
            setData((prev) => ({ ...prev, settings: { ...prev.settings, items } }));
        }
        try {
            const settings = await saveScreenTimeSettings(change);
            setData((prev) => ({ ...prev, settings }));
            sendUsageRules(settings, { t, formatNumber }).catch(() => {});
            return true;
        } catch {
            setData((prev) => ({ ...prev, settings: undoTo }));
            notify(words('saveFailed'), { type: 'error' });
            return false;
        }
    };

    const setLimit = async (item, limit) => {
        if ((Number(limit) || 0) === (item.limit || 0)) return;
        if (await save({ item: { key: item.key, limit: Number(limit) || 0 } })) notify(words('limitSaved'));
    };

    const ignore = async (item) => {
        const sure = await confirmAction(words('ignoreConfirm'), {
            itemName: item.name, confirmLabel: words('ignore'), detail: words('ignoreDetail'),
        });
        if (sure) save({ item: { key: item.key, ignored: true } });
    };

    const clear = async () => {
        if (!(await confirmAction(words('deleteConfirm')))) return;
        try {
            await deleteScreenTime();
            await load();
            notify(words('deleted'));
        } catch {
            notify(words('saveFailed'), { type: 'error' });
        }
    };

    const insightText = ({ id, item, seconds, count, hour, suggestLimit }) => words(`insights.${id === 'overLimit' && count === 1 ? 'overLimitOne' : id}`, {
        name: item?.name,
        time: seconds === undefined ? '' : duration(seconds),
        count: count === undefined ? '' : formatNumber(count),
        hour: hour === undefined ? '' : hourLabel(hour),
        limit: suggestLimit ? duration(suggestLimit * 60) : '',
    });

    const bars = view && (period === 'day'
        ? view.now.hourKinds.map((kinds, hour) => ({ id: hour, label: hourLabel(hour), kinds, mark: hour % 6 === 0 }))
        : Array.from({ length }, (_, i) => dayKey(addDays(last, i + 1 - length))).map((day, i) => ({
            id: day, label: shortDate(day), kinds: view.now.perDay[day] || { focus: 0, neutral: 0, distracting: 0 },
            mark: period === 'week' || i % 7 === 1,
        })));
    const sumOf = (kinds) => KINDS.reduce((sum, kind) => sum + kinds[kind], 0);
    const highest = bars ? Math.max(1, ...bars.map(({ kinds }) => sumOf(kinds))) : 1;
    const ignoredItems = data?.settings.items.filter((item) => item.ignored) || [];
    const average = view && view.nowDays ? view.now.total / view.nowDays : 0;
    const change = view?.beforeDays ? average - view.before.total / view.beforeDays : null;

    const changePeriod = (next) => {
        setPeriod(next);
        setShowAll(false);
    };

    return (
        <AdminLayout title={words('title')}>
            <div className="bs screen-time">
                <div className="screen-time-bar">
                    <div className="admin-tabs" role="group" aria-label={words('period')} data-shortcut="tabs">
                        {Object.keys(PERIODS).map((name) => (
                            <button
                                key={name}
                                type="button"
                                className={`admin-tab ${period === name ? 'active' : ''}`}
                                aria-pressed={period === name}
                                onClick={() => changePeriod(name)}
                            >
                                {words(`periods.${name}`)}
                            </button>
                        ))}
                    </div>
                    <div className="screen-time-dates">
                        <button type="button" onClick={() => setLast(addDays(last, -length))} aria-label={words('earlier')}>‹</button>
                        <span aria-live="polite">{length === 1 ? shortDate(to) : `${shortDate(from)} – ${shortDate(to)}`}</span>
                        <button type="button" disabled={isCurrent} onClick={() => setLast(addDays(last, length))} aria-label={words('later')}>›</button>
                    </div>
                </div>

                {failed && (
                    <section className="bs-card screen-time-empty" role="alert">
                        <p>{words('loadFailed')}</p>
                        <button type="button" className="screen-time-button" onClick={load}>{words('retry')}</button>
                    </section>
                )}
                {!failed && !view && <p role="status">{t('loading')}</p>}
                {!failed && data?.settings.paused && (
                    <section className="bs-card screen-time-paused">
                        <p>{words('paused')}</p>
                        <button type="button" className="screen-time-button" onClick={() => save({ paused: false })}>{words('resume')}</button>
                    </section>
                )}
                {!failed && view && !view.now.total && (
                    <section className="bs-card screen-time-empty">
                        <p>{words('empty')}</p>
                        <p>{words('emptyHelp')}</p>
                    </section>
                )}

                {!failed && view && view.now.total > 0 && (
                    <>
                        <div className="bs-kpis">
                            <div className="bs-kpi">
                                <span className="bs-kpi-label">{words('total')}</span>
                                <span className="bs-kpi-value">{duration(view.now.total)}</span>
                            </div>
                            <div className="bs-kpi">
                                <span className="bs-kpi-label">{words('average')}</span>
                                <span className="bs-kpi-value">{duration(average)}</span>
                                {change !== null && Math.abs(change) >= 60 && (
                                    <span className="bs-kpi-sub">
                                        {words(change > 0 ? 'moreThanBefore' : 'lessThanBefore', { time: duration(Math.abs(change)) })}
                                    </span>
                                )}
                            </div>
                            {['focus', 'distracting'].map((kind) => (
                                <div className="bs-kpi" key={kind}>
                                    <span className="bs-kpi-label">{words(`kinds.${kind}`)}</span>
                                    <span className="bs-kpi-value">{duration(view.now.kinds[kind])}</span>
                                    <span className="bs-kpi-sub">{words('share', { percent: percent(view.now.kinds[kind], view.now.total) })}</span>
                                </div>
                            ))}
                        </div>

                        <section className="bs-card">
                            <header className="bs-card-head">
                                <h2>{words(period === 'day' ? 'byHour' : 'byDay')}</h2>
                                <ul className="screen-time-legend">
                                    {KINDS.map((kind) => <li key={kind} className={`is-${kind}`}>{words(`kinds.${kind}`)}</li>)}
                                </ul>
                            </header>
                            <ol className="screen-time-bars">
                                {bars.map(({ id, label, kinds, mark }) => {
                                    const text = `${label}: ${duration(sumOf(kinds))}. ${KINDS.map((kind) => `${words(`kinds.${kind}`)} ${duration(kinds[kind])}`).join(', ')}`;
                                    return (
                                        <li key={id} title={text}>
                                            <span className="screen-time-visually-hidden">{text}</span>
                                            <div className="screen-time-stack" aria-hidden="true">
                                                {KINDS.map((kind) => kinds[kind] > 0 && (
                                                    <span key={kind} className={`is-${kind}`} style={{ height: `${(kinds[kind] / highest) * 100}%` }} />
                                                ))}
                                            </div>
                                            <span className="screen-time-bar-label" aria-hidden="true">{mark ? label : ''}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>

                        <section className="bs-card">
                            <header className="bs-card-head"><h2>{words('improve')}</h2></header>
                            {view.insights.length ? (
                                <ul className="screen-time-insights">
                                    {view.insights.map((insight) => (
                                        <li key={`${insight.id} ${insight.item?.key}`}>
                                            <span>{insightText(insight)}</span>
                                            {insight.suggestLimit && (
                                                <button
                                                    type="button"
                                                    className="screen-time-button"
                                                    onClick={() => setLimit(insight.item, insight.suggestLimit)}
                                                >
                                                    {words('setLimit', { limit: duration(insight.suggestLimit * 60) })}
                                                </button>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            ) : <p className="screen-time-note">{words('noInsights')}</p>}
                        </section>

                        <section className="bs-card">
                            <header className="bs-card-head"><h2>{words('appsAndSites')}</h2></header>
                            <p className="screen-time-note">{words('listHelp')}</p>
                            <ul className="screen-time-list">
                                {(showAll ? view.now.items : view.now.items.slice(0, FIRST_ROWS)).map((item) => (
                                    <li key={item.key}>
                                        <div className="screen-time-name">
                                            <strong>{item.name}</strong>
                                            {item.key.startsWith('site:') && <span>{item.app}</span>}
                                        </div>
                                        <div className="screen-time-amount">
                                            <span>{duration(item.seconds)}</span>
                                            <div className="screen-time-track" aria-hidden="true">
                                                <span className={`is-${item.kind}`} style={{ width: `${(item.seconds / view.now.items[0].seconds) * 100}%` }} />
                                            </div>
                                        </div>
                                        <select
                                            value={item.kind}
                                            aria-label={words('kindOf', { name: item.name })}
                                            onChange={(event) => save({ item: { key: item.key, kind: event.target.value } })}
                                        >
                                            {KINDS.map((kind) => <option key={kind} value={kind}>{words(`kinds.${kind}`)}</option>)}
                                        </select>
                                        <input
                                            key={item.limit || 0}
                                            type="number"
                                            min="0"
                                            max="1440"
                                            step="5"
                                            defaultValue={item.limit || ''}
                                            placeholder={words('limit')}
                                            aria-label={words('limitOf', { name: item.name })}
                                            onBlur={(event) => setLimit(item, event.target.value)}
                                            onKeyDown={(event) => event.key === 'Enter' && event.target.blur()}
                                        />
                                        <button type="button" className="screen-time-button" onClick={() => ignore(item)}>{words('ignore')}</button>
                                    </li>
                                ))}
                            </ul>
                            {view.now.items.length > FIRST_ROWS && (
                                <button type="button" className="screen-time-button" onClick={() => setShowAll(!showAll)}>
                                    {words(showAll ? 'showFewer' : 'showAll', { count: formatNumber(view.now.items.length) })}
                                </button>
                            )}
                        </section>
                    </>
                )}

                {!failed && data && (
                    <section className="bs-card">
                        <header className="bs-card-head"><h2>{words('recording')}</h2></header>
                        <p className="screen-time-note">{words('privacy')}</p>
                        {ignoredItems.length > 0 && (
                            <div className="screen-time-ignored">
                                <span>{words('ignoredList')}</span>
                                {ignoredItems.map((item) => (
                                    <button key={item.key} type="button" className="screen-time-button" onClick={() => save({ item: { key: item.key, ignored: false } })}>
                                        {words('recordAgain', { name: item.key.replace(/^\w+:/, '') })}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="screen-time-actions">
                            {!data.settings.paused && (
                                <button type="button" className="screen-time-button" onClick={() => save({ paused: true })}>{words('pause')}</button>
                            )}
                            <button type="button" className="screen-time-button is-danger" onClick={clear}>{words('deleteAll')}</button>
                        </div>
                    </section>
                )}
            </div>
        </AdminLayout>
    );
};

export default ScreenTimeAdmin;
