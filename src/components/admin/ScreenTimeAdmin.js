import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminLayout from './AdminLayout';
import ScreenTimeChart from './ScreenTimeChart';
import ScreenTimeFilters from './ScreenTimeFilters';
import ScreenTimeList from './ScreenTimeList';
import ScreenTimeTags from './ScreenTimeTags';
import { useContent } from '../../utils/ContentContext';
import { notify } from '../../utils/adminDialog';
import {
    loadScreenTime, saveScreenTimeSettings, sendUsageRules, syncUsage,
} from '../../utils/screenTimeApi';
import { addDays, screenTimeRange, stepScreenTime } from '../../utils/screenTimeRange';
import { UNTAGGED, cleanTagName, filterDays, keyOf, summarize } from '../../../lib/screenTime';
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

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Seconds per item in one part of the period, most first. */
const topItems = (days, settings, preferred, hour) => {
    const part = hour === undefined ? days : days.map((day) => ({
        ...day,
        entries: day.entries.filter((entry) => entry.hours[hour]).map((entry) => ({ ...entry, hours: { [hour]: entry.hours[hour] } })),
    }));
    return summarize(part, settings, preferred).items.slice(0, TIP_ROWS);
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
    const saved = useRef(null); // the settings as the server has them
    const saves = useRef({ last: Promise.resolve(), waiting: 0 });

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
            if (request.current !== id) return;
            saved.current = loaded.settings;
            setData({ ...loaded, period, from, to });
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

    // Without tags that have been deleted
    const selected = useMemo(() => {
        const ids = [UNTAGGED, ...(data?.settings.tags || []).map(({ id }) => id)];
        return new Set(ids.filter((id) => selectedTags.has(id)));
    }, [data, selectedTags]);

    const view = useMemo(() => {
        if (!data) return null;
        const { settings } = data;
        const { from: start, to: end } = data;
        const isToday = data.period === 'day' && end === dayKey(new Date());
        const preferred = [...selected];
        const matching = (days) => filterDays(days, settings, { tags: preferred, search });
        const allNow = data.days.filter(({ day }) => day >= start && day <= end);
        const allBefore = data.days.filter(({ day }) => day < start);
        const nowList = matching(allNow);
        const beforeList = matching(allBefore);
        const all = summarize(allNow, settings);
        const now = summarize(nowList, settings, preferred);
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
            ? now.hours.map((_, hour) => topItems(nowList, settings, preferred, hour))
            : dates.map((date) => topItems(nowList.filter(({ day }) => day === date), settings, preferred));
        return {
            period: data.period, isToday, all, now, before, nowDays, beforeDays, oldSeconds, dates, tops, overLimit,
        };
    }, [data, search, selected]);

    const words = (key, values = {}) =>
        Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), t(`admin.screenTime.${key}`));
    const isDay = view?.period === 'day';
    const isFiltered = selected.size > 0 || Boolean(search.trim());
    const tags = data?.settings.tags || [];
    const allTags = [...tags, { id: UNTAGGED, name: words('untagged') }];
    const colors = new Map(tags.map(({ id, color }) => [id, `var(--screen-time-${color + 1})`]));
    const toneOf = (id) => ({ '--tone': colors.get(id) || 'var(--ui-text-muted)' });
    // Most time first, and what has no tag last
    const tagTimes = view ? allTags.map((tag) => ({ ...tag, seconds: view.all.tags[tag.id] }))
        .filter(({ id, seconds }) => id !== UNTAGGED || seconds > 0 || selected.has(id))
        .sort((a, b) => (a.id === UNTAGGED) - (b.id === UNTAGGED) || b.seconds - a.seconds) : [];
    const chartTags = view ? allTags.filter(({ id }) => view.now.hourTags.some((times) => times[id] > 0)) : [];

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

    /**
     * Saves one change after the other. job sends it and gives the new settings; preview is how they look until then.
     * Whether it worked.
     */
    const save = (job, preview = (settings) => settings) => {
        const queue = saves.current;
        setData((prev) => ({ ...prev, settings: preview(prev.settings) }));
        queue.waiting += 1;
        queue.last = queue.last.then(job).then((settings) => {
            queue.waiting -= 1;
            saved.current = settings;
            if (!queue.waiting) setData((prev) => ({ ...prev, settings }));
            sendUsageRules(settings, { t, formatNumber }).catch(() => {});
            return true;
        }, () => {
            queue.waiting -= 1;
            notify(words('saveFailed'), { type: 'error' });
            load();
            return false;
        });
        return queue.last;
    };

    /** change: from the tags the item has, what is to be different about it. */
    const saveItem = (key, change) => {
        const changed = (settings) => ({ key, ...change(settings.items.find((item) => item.key === key)?.tags || []) });
        return save(
            () => saveScreenTimeSettings({ item: changed(saved.current) }),
            (settings) => {
                const old = settings.items.find((item) => item.key === key);
                return { ...settings, items: [...settings.items.filter((item) => item !== old), { ...old, ...changed(settings) }] };
            },
        );
    };

    /** Several can be typed at once, with commas between them. Names that are new become tags. */
    const addTags = async ({ key }, text) => {
        const names = text.split(',').map((name) => cleanTagName(name.trim().replace(/^#+/, ''))).filter(Boolean);
        if (!names.length) return false;
        const known = names.map((name) => tags.find((tag) => sameName(tag.name, name))?.id);
        const adding = (ids) => (own) => ({ tags: [...new Set([...own, ...ids])] });
        if (known.every(Boolean)) return saveItem(key, adding(known));
        return save(async () => {
            const ids = [];
            for (const name of names) {
                const find = () => saved.current.tags.find((tag) => sameName(tag.name, name));
                if (!find()) saved.current = await saveScreenTimeSettings({ tag: { name } });
                ids.push(find().id);
            }
            const own = saved.current.items.find((item) => item.key === key)?.tags || [];
            return saveScreenTimeSettings({ item: { key, ...adding(ids)(own) } });
        });
    };

    const removeTag = ({ key }, id) => saveItem(key, (own) => ({ tags: own.filter((one) => one !== id) }));

    const setLimit = async (item, value) => {
        const limit = Number(value) || 0;
        if (limit === (item.limit || 0)) return;
        if (await saveItem(item.key, () => ({ limit }))) notify(words('limitSaved'));
    };

    const renameTag = ({ id }, typed) => {
        const name = cleanTagName(typed);
        if (allTags.some((tag) => tag.id !== id && sameName(tag.name, name))) {
            notify(words('tagExists'), { type: 'error' });
            return false;
        }
        return save(() => saveScreenTimeSettings({ tag: { id, name } }));
    };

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
        ? view.now.hourTags.map((times, hour) => ({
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
                    </div>
                    {!isCurrent && (
                        <button type="button" className="screen-time-button" onClick={() => setDate(addDays(new Date(), 0))}>{words('today')}</button>
                    )}
                    {!failed && view && view.all.total > 0 && (
                        <ScreenTimeFilters
                            tags={tagTimes}
                            selected={selected}
                            onSelect={setSelectedTags}
                            search={search}
                            onSearch={setSearch}
                            words={words}
                            duration={duration}
                            toneOf={toneOf}
                        />
                    )}
                </div>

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
                                {isFiltered && <p>{words('ofAll', { time: duration(view.all.total) })}</p>}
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
                        </section>

                        <ScreenTimeTags
                            tags={tagTimes}
                            total={view.all.total}
                            selected={selected}
                            onToggle={toggleTag}
                            onRename={renameTag}
                            onDelete={({ id }) => save(() => saveScreenTimeSettings({ removeTag: id }))}
                            words={words}
                            duration={duration}
                            percent={percent}
                            toneOf={toneOf}
                        />

                        <section className="bs-card">
                            <header className="bs-card-head bs-card-head-wrap">
                                <h2>{words(isDay ? 'byHour' : 'byDay')}</h2>
                                <ul className="screen-time-legend">
                                    {chartTags.map((tag) => <li key={tag.id} style={toneOf(tag.id)}>{tag.name}</li>)}
                                    {!isDay && <li className="is-average">{words('averageLine', { time: duration(average) })}</li>}
                                </ul>
                            </header>
                            <ScreenTimeChart
                                bars={bars}
                                tags={chartTags}
                                toneOf={toneOf}
                                average={isDay ? 0 : average}
                                words={words}
                                duration={duration}
                                onPick={isDay ? null : openDay}
                            />
                            {(!isDay || view.now.items.some((item) => item.tags.length > 1)) && (
                                <p className="screen-time-note">
                                    {!isDay && words('chartHelp')} {view.now.items.some((item) => item.tags.length > 1) && words('chartShared')}
                                </p>
                            )}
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
                            tags={tags}
                            selected={selected}
                            toneOf={toneOf}
                            items={view.now.items}
                            total={view.all.total}
                            changeOf={changeOf}
                            words={words}
                            duration={duration}
                            percent={percent}
                            onToggleTag={toggleTag}
                            onAddTags={addTags}
                            onRemoveTag={removeTag}
                            onLimit={setLimit}
                        />
                    </div>
                )}
            </div>
        </AdminLayout>
    );
};

export default ScreenTimeAdmin;
