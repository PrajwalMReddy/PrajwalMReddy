import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminLayout from './AdminLayout';
import ScreenTimeCategories from './ScreenTimeCategories';
import ScreenTimeChart from './ScreenTimeChart';
import ScreenTimeFilters from './ScreenTimeFilters';
import ScreenTimeList from './ScreenTimeList';
import { useContent } from '../../utils/ContentContext';
import { notify } from '../../utils/adminDialog';
import {
    loadScreenTime, saveScreenTimeSettings, sendUsageRules, syncUsage,
} from '../../utils/screenTimeApi';
import { addDays, screenTimeRange, stepScreenTime } from '../../utils/screenTimeRange';
import {
    OTHER, cleanTags, filterDays, keyOf, summarize,
} from '../../../lib/screenTime';
import '../../admin-screen-time.css';

const PERIODS = ['day', 'week', 'month'];
const TIP_ROWS = 3;
const SELECTED_TAGS_KEY = 'admin_screen_time_selected_tags';

const dayKey = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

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

const readSelectedTags = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(SELECTED_TAGS_KEY));
        return new Set(Array.isArray(saved) ? saved : []);
    } catch {
        return new Set();
    }
};

// Set as the colour of anything that stands for a category
const toneOf = ({ color }) => ({ '--tone': color === undefined ? 'var(--ui-text-muted)' : `var(--screen-time-${color + 1})` });

/** Seconds per item in one part of the period, most first. */
const topItems = (days, settings, hour) => {
    const part = hour === undefined ? days : days.map((day) => ({
        ...day,
        entries: day.entries.filter((entry) => entry.hours[hour]).map((entry) => ({ ...entry, hours: { [hour]: entry.hours[hour] } })),
    }));
    return summarize(part, settings).items.slice(0, TIP_ROWS);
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
    const [date, setDate] = useState(() => addDays(new Date(), 0)); // a day in the period shown
    const [data, setData] = useState(null);
    const [failed, setFailed] = useState(false);
    const [selectedTags, setSelectedTags] = useState(readSelectedTags);
    const [search, setSearch] = useState('');
    const request = useRef(0);
    const lastSave = useRef(Promise.resolve());

    const range = screenTimeRange(period, date);
    const from = dayKey(range.first);
    const to = dayKey(range.last);
    const compareFrom = dayKey(range.compareFrom);
    const isCurrent = to >= dayKey(new Date());

    const load = useCallback(async () => {
        request.current += 1;
        const id = request.current;
        setFailed(false);
        try {
            // In the desktop app, what it recorded in the last minutes counts too
            await syncUsage().catch(() => {});
            // With the period before it, to compare
            const loaded = await loadScreenTime(compareFrom, to);
            // What is shown stays until the new period is there
            if (request.current === id) setData({ ...loaded, period, from, to });
        } catch (error) {
            if (request.current !== id) return;
            console.error('Screen time failed to load:', error);
            setFailed(true);
        }
    }, [compareFrom, from, period, to]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        const onVisible = () => document.visibilityState === 'visible' && load();
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [load]);

    useEffect(() => {
        try {
            localStorage.setItem(SELECTED_TAGS_KEY, JSON.stringify([...selectedTags]));
        } catch {
            // Only not remembered
        }
    }, [selectedTags]);

    // Every tag in use, by name. count: how many apps and websites have it
    const tags = useMemo(() => {
        const found = new Map();
        (data?.settings.items || []).forEach((item) => (item.tags || []).forEach((name) => {
            const id = name.toLowerCase();
            found.set(id, { id, name: found.get(id)?.name || name, count: (found.get(id)?.count || 0) + 1 });
        }));
        return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
    }, [data]);
    // Without tags that nothing has any more
    const selected = useMemo(() => new Set(tags.map(({ id }) => id).filter((id) => selectedTags.has(id))), [tags, selectedTags]);

    const view = useMemo(() => {
        if (!data) return null;
        const { settings } = data;
        const { from: start, to: end } = data;
        const isToday = data.period === 'day' && end === dayKey(new Date());
        const matching = (days) => filterDays(days, settings, { tags: [...selected], search });
        const allNow = data.days.filter(({ day }) => day >= start && day <= end);
        const allBefore = data.days.filter(({ day }) => day < start);
        const nowList = matching(allNow);
        const beforeList = matching(allBefore);
        const all = summarize(allNow, settings);
        const now = summarize(nowList, settings);
        const before = summarize(isToday ? upToNow(beforeList) : beforeList, settings);
        // Days without anything that matches count too
        const nowDays = Object.keys(all.perDay).length;
        const recordedBefore = new Set(allBefore.map(({ day }) => day)).size;
        // One day alone doesn't show what is usual
        const beforeDays = data.period === 'day' && recordedBefore < 2 ? 0 : recordedBefore;
        const overLimit = countOverLimit(allNow, all.items);
        const oldSeconds = new Map(before.items.map((item) => [item.key, item.seconds]));
        const [year, month, first] = start.split('-').map(Number);
        const dates = [];
        for (let i = 0; !dates.includes(end); i++) dates.push(dayKey(new Date(year, month - 1, first + i)));
        const tops = data.period === 'day'
            ? now.hours.map((_, hour) => topItems(nowList, settings, hour))
            : dates.map((date) => topItems(nowList.filter(({ day }) => day === date), settings));
        return {
            period: data.period, isToday, all, now, before, nowDays, beforeDays, oldSeconds, dates, tops, overLimit,
        };
    }, [data, search, selected]);

    const words = (key, values = {}) =>
        Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), t(`admin.screenTime.${key}`));
    const isDay = view?.period === 'day';
    const other = { id: OTHER, name: words('other') };
    const categories = [...(data?.settings.categories || []), other];
    // Most time first, and what has no category last
    const timeIn = ({ id }) => (id === OTHER ? 0 : view.now.categories[id]);
    const usedCategories = view ? categories.filter(({ id }) => view.now.categories[id] > 0).sort((a, b) => timeIn(b) - timeIn(a)) : [];

    const duration = (seconds) => {
        const minutes = Math.round(seconds / 60);
        if (!minutes) return words(seconds > 0 ? 'lessThanMinute' : 'minutes', { m: formatNumber(0) });
        const values = { h: formatNumber(Math.floor(minutes / 60)), m: formatNumber(minutes % 60) };
        if (minutes < 60) return words('minutes', values);
        return words(minutes % 60 ? 'hoursMinutes' : 'hours', values);
    };
    const percent = (part, whole) => {
        const share = whole ? Math.round((part / whole) * 100) : 0;
        return !share && part > 0 ? `<${formatNumber(1)}%` : `${formatNumber(share)}%`;
    };
    const shortDate = (key) => formatDate(key, { year: false });
    const hourLabel = (hour) => formatTime(hour, { minutes: false });

    const saveCategories = async (change) => {
        try {
            const settings = await saveScreenTimeSettings(change);
            setData((prev) => ({ ...prev, settings }));
            return settings;
        } catch {
            notify(words('saveFailed'), { type: 'error' });
            return null;
        }
    };

    const save = async (change, undoTo = data.settings) => {
        // Shown at once, put back if saving fails
        if (change.item) {
            const old = undoTo.items.find((item) => item.key === change.item.key);
            const items = [...undoTo.items.filter((item) => item.key !== change.item.key), { ...old, ...change.item }];
            setData((prev) => ({ ...prev, settings: { ...prev.settings, items } }));
        }
        try {
            lastSave.current = lastSave.current.catch(() => {}).then(() => saveScreenTimeSettings(change));
            const mine = lastSave.current;
            const settings = await mine;
            // A later change is shown already
            if (lastSave.current === mine) setData((prev) => ({ ...prev, settings }));
            sendUsageRules(settings, { t, formatNumber }).catch(() => {});
            return true;
        } catch {
            setData((prev) => ({ ...prev, settings: undoTo }));
            notify(words('saveFailed'), { type: 'error' });
            return false;
        }
    };

    /** Gives the item the category with that name, which is made if there is none. */
    const setNewCategory = async (item, name) => {
        const isSame = (category) => category.name.toLowerCase() === name.toLowerCase();
        const found = [...data.settings.categories, other].find(isSame);
        if (found) return save({ item: { key: item.key, category: found.id } });
        const saved = await saveCategories({ category: { name } });
        return Boolean(saved) && save({ item: { key: item.key, category: saved.categories.at(-1).id } }, saved);
    };

    const setLimit = async (item, limit) => {
        if ((Number(limit) || 0) === (item.limit || 0)) return;
        if (await save({ item: { key: item.key, limit: Number(limit) || 0 } })) notify(words('limitSaved'));
    };

    const setTags = (item, tags) => save({ item: { key: item.key, tags: cleanTags(tags) } });

    const toggleTag = (id) => {
        const next = new Set(selected);
        if (!next.delete(id)) next.add(id);
        setSelectedTags(next);
    };

    const clearFilters = () => {
        setSelectedTags(new Set());
        setSearch('');
    };

    const dayName = (key) => {
        if (key === dayKey(new Date())) return words('today');
        if (key === dayKey(addDays(new Date(), -1))) return words('yesterday');
        return shortDate(key);
    };

    const bars = view && (isDay
        ? view.now.hourCategories.map((times, hour) => ({
            id: hour, title: hourLabel(hour), label: hour % 6 === 0 ? hourLabel(hour) : '', times, top: view.tops[hour],
        }))
        : view.dates.map((day, i) => ({
            id: day,
            title: dayName(day),
            label: view.period === 'week' || i % 7 === 0 ? shortDate(day) : '',
            times: view.now.perDay[day] || {},
            top: view.tops[i],
        })));
    const totalOf = ({ times }) => Object.values(times).reduce((sum, seconds) => sum + seconds, 0);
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

    const limits = view ? data.settings.items.filter((item) => item.limit).map(({ key, limit }) => {
        const item = view.all.items.find((one) => one.key === key);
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
        setDate(new Date(year, month - 1, day));
        setPeriod('day');
    };

    return (
        <AdminLayout title={words('title')}>
            <div className="bs screen-time">
                <div className="screen-time-bar">
                    <div className="admin-tabs" role="group" aria-label={words('period')} data-shortcut="tabs">
                        {PERIODS.map((name) => (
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
                        <button type="button" onClick={() => setDate(stepScreenTime(period, date, -1))} aria-label={words('earlier')}>‹</button>
                        <span aria-live="polite">{period === 'day' ? dayName(to) : `${shortDate(from)} – ${shortDate(to)}`}</span>
                        <button type="button" disabled={isCurrent} onClick={() => setDate(stepScreenTime(period, date, 1))} aria-label={words('later')}>›</button>
                        {!isCurrent && (
                            <button type="button" onClick={() => setDate(addDays(new Date(), 0))}>{words('today')}</button>
                        )}
                    </div>
                </div>

                {!failed && view && view.all.total > 0 && (
                    <ScreenTimeFilters
                        tags={tags}
                        selected={selected}
                        onSelect={setSelectedTags}
                        search={search}
                        onSearch={setSearch}
                        words={words}
                    >
                        <ScreenTimeCategories
                            categories={data.settings.categories}
                            words={words}
                            toneOf={toneOf}
                            onSave={async (category) => Boolean(await saveCategories({ category }))}
                            onDelete={({ id }) => saveCategories({ removeCategory: id })}
                        />
                    </ScreenTimeFilters>
                )}

                {failed && (
                    <section className="bs-card screen-time-empty" role="alert">
                        <p>{words('loadFailed')}</p>
                        <button type="button" className="screen-time-button" onClick={load}>{words('retry')}</button>
                    </section>
                )}
                {!failed && !view && <p role="status">{t('loading')}</p>}
                {!failed && view && !view.all.total && (
                    <section className="bs-card screen-time-empty">
                        <p>{words('empty')}</p>
                        <p>{words('emptyHelp')}</p>
                    </section>
                )}

                {!failed && view && view.all.total > 0 && !view.now.total && (
                    <section className="bs-card screen-time-empty">
                        <p>{words('noMatches')}</p>
                        <button type="button" className="screen-time-button" onClick={clearFilters}>{words('clearFilters')}</button>
                    </section>
                )}

                {!failed && view && view.now.total > 0 && (
                    <div className={`screen-time-view ${data.period === period && data.to === to ? '' : 'is-loading'}`}>
                        <section className="bs-card screen-time-summary">
                            <div className="screen-time-total">
                                <h2>{isDay ? dayName(data.to) : words('total')}</h2>
                                <strong>{duration(view.now.total)}</strong>
                                {view.now.total < view.all.total && <p>{words('ofAll', { time: duration(view.all.total) })}</p>}
                                {comparison() && <p>{comparison()}</p>}
                            </div>
                            <dl className="screen-time-figures screen-time-facts">
                                {facts().map(({ id, value, detail }) => (
                                    <div key={id}>
                                        <dt>{words(`facts.${id}`)}</dt>
                                        <dd>{value}{detail && <span>{detail}</span>}</dd>
                                    </div>
                                ))}
                            </dl>
                            <div className="screen-time-split">
                                <div className="screen-time-split-bar" aria-hidden="true">
                                    {usedCategories.map((category) => (
                                        <span key={category.id} style={{ ...toneOf(category), flexGrow: view.now.categories[category.id] }} />
                                    ))}
                                </div>
                                <dl className="screen-time-figures">
                                    {usedCategories.map((category) => (
                                        <div key={category.id} style={toneOf(category)}>
                                            <dt>{category.name}</dt>
                                            <dd>{duration(view.now.categories[category.id])}<span>{percent(view.now.categories[category.id], view.now.total)}</span></dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        </section>

                        <section className="bs-card">
                            <header className="bs-card-head bs-card-head-wrap">
                                <h2>{words(isDay ? 'byHour' : 'byDay')}</h2>
                                <ul className="screen-time-legend">
                                    {usedCategories.map((category) => <li key={category.id} style={toneOf(category)}>{category.name}</li>)}
                                    {!isDay && <li className="is-average">{words('averageLine', { time: duration(average) })}</li>}
                                </ul>
                            </header>
                            <ScreenTimeChart
                                bars={bars}
                                categories={categories}
                                toneOf={toneOf}
                                average={isDay ? 0 : average}
                                words={words}
                                duration={duration}
                                onPick={isDay ? null : openDay}
                            />
                            {!isDay && <p className="screen-time-note">{words('chartHelp')}</p>}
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

                        <ScreenTimeList
                            categories={categories}
                            toneOf={toneOf}
                            items={view.now.items}
                            total={view.now.total}
                            changeOf={changeOf}
                            words={words}
                            duration={duration}
                            percent={percent}
                            onCategory={(item, category) => save({ item: { key: item.key, category } })}
                            tags={tags}
                            selectedTags={selected}
                            onTags={setTags}
                            onToggleTag={toggleTag}
                            onNewCategory={setNewCategory}
                            onLimit={setLimit}
                        />
                    </div>
                )}
            </div>
        </AdminLayout>
    );
};

export default ScreenTimeAdmin;
