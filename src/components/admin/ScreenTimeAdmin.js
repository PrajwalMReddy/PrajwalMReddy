import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminLayout from './AdminLayout';
import ScreenTimeChart from './ScreenTimeChart';
import ScreenTimeList from './ScreenTimeList';
import { useContent } from '../../utils/ContentContext';
import { confirmAction, notify } from '../../utils/adminDialog';
import {
    deleteScreenTime, loadScreenTime, saveScreenTimeSettings, sendUsageRules, syncUsage,
} from '../../utils/screenTimeApi';
import { screenTimeInsights } from '../../utils/screenTimeInsights';
import { KINDS, keyOf, summarize } from '../../../lib/screenTime';
import '../../admin-screen-time.css';

const PERIODS = { day: 1, week: 7, month: 30 };
// How many days before the period it is compared with: a day with the week before it
const COMPARE = { day: 7, week: 7, month: 30 };
const TIP_ROWS = 3;
const GOOD_NEWS = ['lessDistraction', 'bestHour'];

const dayKey = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const addDays = (date, count) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);

/** What was recorded up to this time of day, to compare a day that is not over with whole ones. */
const upToNow = (days, now = new Date()) => days.map((day) => ({
    ...day,
    entries: day.entries.map((entry) => ({
        ...entry,
        hours: Object.fromEntries(Object.entries(entry.hours)
            .filter(([hour]) => hour <= now.getHours())
            .map(([hour, seconds]) => [hour, Number(hour) === now.getHours() ? seconds * (now.getMinutes() / 60) : seconds])),
    })),
}));

/** Seconds per item in one part of the period, most first. */
const topItems = (days, items, hour) => {
    const part = hour === undefined ? days : days.map((day) => ({
        ...day,
        entries: day.entries.filter((entry) => entry.hours[hour]).map((entry) => ({ ...entry, hours: { [hour]: entry.hours[hour] } })),
    }));
    return summarize(part, items).items.slice(0, TIP_ROWS);
};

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
    const [period, setPeriod] = useState('day');
    const [last, setLast] = useState(() => addDays(new Date(), 0)); // the period's last day
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState(false);
    const request = useRef(0);

    const length = PERIODS[period];
    const from = dayKey(addDays(last, 1 - length));
    const to = dayKey(last);
    const isCurrent = to >= dayKey(new Date());

    const load = useCallback(async () => {
        request.current += 1;
        const id = request.current;
        setFailed(false);
        try {
            // In the desktop app, what it recorded in the last minutes counts too
            await syncUsage().catch(() => {});
            // With the period before it, to compare
            const loaded = await loadScreenTime(dayKey(addDays(last, 1 - length - COMPARE[period])), to);
            // What is shown stays until the new period is there
            if (request.current === id) setData({ ...loaded, period, last });
        } catch (error) {
            if (request.current !== id) return;
            console.error('Screen time failed to load:', error);
            setFailed(true);
        }
    }, [last, length, period, to]);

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
        const days = PERIODS[data.period];
        const start = dayKey(addDays(data.last, 1 - days));
        const end = dayKey(data.last);
        const isToday = data.period === 'day' && end === dayKey(new Date());
        const nowList = data.days.filter(({ day }) => day >= start && day <= end);
        const beforeList = data.days.filter(({ day }) => day < start);
        const now = summarize(nowList, items);
        const before = summarize(isToday ? upToNow(beforeList) : beforeList, items);
        const nowDays = Object.keys(now.perDay).length;
        const recordedBefore = new Set(beforeList.map(({ day }) => day)).size;
        // One day alone doesn't show what is usual
        const beforeDays = data.period === 'day' && recordedBefore < 2 ? 0 : recordedBefore;
        const overLimit = countOverLimit(nowList, now.items);
        const oldSeconds = new Map(before.items.map((item) => [item.key, item.seconds]));
        const dates = Array.from({ length: days }, (_, i) => dayKey(addDays(data.last, i + 1 - days)));
        const tops = data.period === 'day'
            ? now.hours.map((_, hour) => topItems(nowList, items, hour))
            : dates.map((date) => topItems(nowList.filter(({ day }) => day === date), items));
        return {
            period: data.period, isToday, now, before, nowDays, beforeDays, oldSeconds, dates, tops, overLimit,
            insights: screenTimeInsights({ now, nowDays, before, beforeDays, overLimit }),
        };
    }, [data]);

    const words = (key, values = {}) =>
        Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), t(`admin.screenTime.${key}`));
    const isDay = view?.period === 'day';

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

    const insightText = ({ id, item, seconds, count, hour, suggestLimit }) => words(
        `${isDay ? 'insightsDay' : 'insights'}.${id === 'overLimit' && count === 1 && !isDay ? 'overLimitOne' : id}`,
        {
            name: item?.name,
            time: seconds === undefined ? '' : duration(seconds),
            count: count === undefined ? '' : formatNumber(count),
            hour: hour === undefined ? '' : hourLabel(hour),
            limit: suggestLimit ? duration(suggestLimit * 60) : '',
        },
    );

    const dayName = (key) => {
        if (key === dayKey(new Date())) return words('today');
        if (key === dayKey(addDays(new Date(), -1))) return words('yesterday');
        return shortDate(key);
    };

    const bars = view && (isDay
        ? view.now.hourKinds.map((kinds, hour) => ({
            id: hour, title: hourLabel(hour), label: hour % 6 === 0 ? hourLabel(hour) : '', kinds, top: view.tops[hour],
        }))
        : view.dates.map((day, i) => ({
            id: day,
            title: dayName(day),
            label: view.period === 'week' || i % 7 === 1 ? shortDate(day) : '',
            kinds: view.now.perDay[day] || { focus: 0, neutral: 0, distracting: 0 },
            top: view.tops[i],
        })));
    const totalOf = ({ kinds }) => KINDS.reduce((sum, kind) => sum + kinds[kind], 0);
    const ignoredItems = data?.settings.items.filter((item) => item.ignored) || [];
    const average = view?.nowDays ? view.now.total / view.nowDays : 0;

    const changeText = (change) => {
        const than = isDay ? (view.isToday ? 'ThanUsualByNow' : 'ThanUsual') : 'ThanBefore';
        return words(`${change > 0 ? 'more' : 'less'}${than}`, { time: duration(Math.abs(change)) });
    };

    const comparison = () => {
        if (!view.beforeDays) return null;
        const change = average - view.before.total / view.beforeDays;
        return Math.abs(change) < 5 * 60 ? words(isDay ? 'sameAsUsual' : 'sameAsBefore') : changeText(change);
    };

    /** How an item's time per day differs from before, when that is worth mentioning. */
    const changeOf = (item) => {
        if (!view.beforeDays) return null;
        const change = item.seconds / view.nowDays - (view.oldSeconds.get(item.key) || 0) / view.beforeDays;
        if (Math.abs(change) < 5 * 60) return null;
        return { short: `${change > 0 ? '↑' : '↓'} ${duration(Math.abs(change))}`, full: changeText(change) };
    };

    const facts = () => {
        const busiest = bars.reduce((best, bar) => (totalOf(bar) > totalOf(best) ? bar : best));
        const late = [23, 0, 1, 2, 3, 4].reduce((sum, hour) => sum + view.now.hours[hour], 0);
        const [first] = view.now.items;
        return [
            !isDay && { id: 'average', value: duration(average) },
            { id: 'mostUsed', value: first.name, detail: duration(first.seconds) },
            { id: isDay ? 'busiestHour' : 'busiestDay', value: busiest.title, detail: duration(totalOf(busiest)) },
            { id: 'lateNight', value: duration(late) },
        ].filter(Boolean);
    };

    const limits = view ? data.settings.items.filter((item) => item.limit && !item.ignored).map(({ key, limit }) => {
        const item = view.now.items.find((one) => one.key === key);
        return {
            key,
            name: item?.name || key.replace(/^\w+:/, ''),
            allowed: limit * 60,
            used: item ? item.seconds / view.nowDays : 0,
            daysOver: view.overLimit.find((over) => over.item.key === key)?.count || 0,
        };
    }).sort((a, b) => b.used / b.allowed - a.used / a.allowed) : [];

    const limitText = ({ allowed, used, daysOver }) => {
        if (!isDay) return words('daysOver', { count: formatNumber(daysOver), days: formatNumber(view.nowDays) });
        const left = allowed - used;
        return words(left >= 0 ? 'timeLeft' : 'timeOver', { time: duration(Math.abs(left)) });
    };

    const openDay = (key) => {
        const [year, month, day] = key.split('-').map(Number);
        setLast(new Date(year, month - 1, day));
        setPeriod('day');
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
                                onClick={() => setPeriod(name)}
                            >
                                {words(`periods.${name}`)}
                            </button>
                        ))}
                    </div>
                    <div className="screen-time-dates">
                        <button type="button" onClick={() => setLast(addDays(last, -length))} aria-label={words('earlier')}>‹</button>
                        <span aria-live="polite">{length === 1 ? dayName(to) : `${shortDate(from)} – ${shortDate(to)}`}</span>
                        <button type="button" disabled={isCurrent} onClick={() => setLast(addDays(last, length))} aria-label={words('later')}>›</button>
                        {!isCurrent && (
                            <button type="button" onClick={() => setLast(addDays(new Date(), 0))}>{words('today')}</button>
                        )}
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
                    <div className={`screen-time-view ${data.period === period && data.last === last ? '' : 'is-loading'}`}>
                        <section className="bs-card screen-time-summary">
                            <div className="screen-time-total">
                                <h2>{isDay ? dayName(dayKey(data.last)) : words('total')}</h2>
                                <strong>{duration(view.now.total)}</strong>
                                {comparison() && <p>{comparison()}</p>}
                            </div>
                            <div className="screen-time-split">
                                <div className="screen-time-split-bar" aria-hidden="true">
                                    {KINDS.map((kind) => view.now.kinds[kind] > 0 && (
                                        <span key={kind} className={`is-${kind}`} style={{ flexGrow: view.now.kinds[kind] }} />
                                    ))}
                                </div>
                                <ul>
                                    {KINDS.map((kind) => (
                                        <li key={kind} className={`is-${kind}`}>
                                            <span>{words(`kinds.${kind}`)}</span>
                                            <strong>{duration(view.now.kinds[kind])}</strong>
                                            <span>{percent(view.now.kinds[kind], view.now.total)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <dl className="screen-time-facts">
                                {facts().map(({ id, value, detail }) => (
                                    <div key={id}>
                                        <dt>{words(`facts.${id}`)}</dt>
                                        <dd>{value}{detail && <span>{detail}</span>}</dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <section className="bs-card">
                            <header className="bs-card-head bs-card-head-wrap">
                                <h2>{words(isDay ? 'byHour' : 'byDay')}</h2>
                                <ul className="screen-time-legend">
                                    {KINDS.map((kind) => <li key={kind} className={`is-${kind}`}>{words(`kinds.${kind}`)}</li>)}
                                    {!isDay && <li className="is-average">{words('averageLine', { time: duration(average) })}</li>}
                                </ul>
                            </header>
                            <ScreenTimeChart
                                bars={bars}
                                average={isDay ? 0 : average}
                                words={words}
                                duration={duration}
                                onPick={isDay ? null : openDay}
                            />
                            {!isDay && <p className="screen-time-note">{words('chartHelp')}</p>}
                        </section>

                        <div className={limits.length ? 'screen-time-columns' : ''}>
                            <section className="bs-card">
                                <header className="bs-card-head"><h2>{words('improve')}</h2></header>
                                {view.insights.length ? (
                                    <ul className="screen-time-insights">
                                        {view.insights.map((insight) => (
                                            <li key={`${insight.id} ${insight.item?.key}`} className={GOOD_NEWS.includes(insight.id) ? 'is-good' : ''}>
                                                <div>
                                                    <p>{insightText(insight)}</p>
                                                    {insight.suggestLimit && (
                                                        <button
                                                            type="button"
                                                            className="screen-time-button"
                                                            onClick={() => setLimit(insight.item, insight.suggestLimit)}
                                                        >
                                                            {words('setLimit', { limit: duration(insight.suggestLimit * 60) })}
                                                        </button>
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                ) : <p className="screen-time-note">{words('noInsights')}</p>}
                            </section>
                            {limits.length > 0 && (
                                <section className="bs-card">
                                    <header className="bs-card-head"><h2>{words('limits')}</h2></header>
                                    <ul className="screen-time-limits">
                                        {limits.map((limit) => (
                                            <li key={limit.key} className={limit.used > limit.allowed ? 'is-over' : limit.used >= limit.allowed * 0.8 ? 'is-near' : ''}>
                                                <div><strong>{limit.name}</strong><span>{limitText(limit)}</span></div>
                                                <div className="screen-time-track" aria-hidden="true">
                                                    <span style={{ width: `${Math.min(100, (limit.used / limit.allowed) * 100)}%` }} />
                                                </div>
                                                <small>{words(isDay ? 'usedOf' : 'usedOfPerDay', { time: duration(limit.used), limit: duration(limit.allowed) })}</small>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}
                        </div>

                        <ScreenTimeList
                            items={view.now.items}
                            total={view.now.total}
                            changeOf={changeOf}
                            words={words}
                            duration={duration}
                            percent={percent}
                            onKind={(item, kind) => save({ item: { key: item.key, kind } })}
                            onLimit={setLimit}
                            onIgnore={ignore}
                        />
                    </div>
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
