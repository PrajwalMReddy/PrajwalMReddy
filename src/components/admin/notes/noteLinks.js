/**
 * Linked widget fields: which values a widget offers to others (outputs), which of its fields
 * can take a computed value (inputs), and how a whole note's links are worked out.
 *
 * These two lists are the allowlist. They are deliberately small: add an output or an input
 * here and it shows in the link editor and must be added to doc/firescript.md, which
 * scripts/test-firescript.mjs checks against this file.
 *
 * Links live on the block as `links: { <input>: "<expression>" }`. They are computed whenever
 * the note is drawn (editor, dashboard, PDF, Markdown) and never written back: the field's
 * stored value stays what it was typed as (or what it was when the link was removed).
 */
import { BUILTIN_ENUMS, BUILTIN_STRUCTS, dateText, evaluate, isEnum, isBuiltinName, isError, makeEnum, isRecord, isTuple, makeError, makeRecord, makeTuple, parse, parseDateText, readDefinitions, tokenize, typeOf, typeOfExpression, valueType } from './fireScript.js';
import { CHART_MAX_POINTS, chartPoints, chartTarget } from './noteChart.js';
import { habitDays, habitDaysChanges, habitDoneKeys } from './noteHabits.js';
import { sessionDay, timeLogDays, timeLogFromDays, timeLogMsSince, timeLogRunningMs, timeLogSessions, timeLogStartedAt, timeLogTodayMs, timeLogWeekMs, toMinutes } from './noteTimeLog.js';

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const dayKey = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const currentMonth = (now) => dayKey(new Date(now)).slice(0, 7);

const stripTags = (value) =>
    String(value ?? '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();

const todoItems = (block) => {
    if (Array.isArray(block.todos)) return block.todos.filter((item) => String(item?.text ?? '').trim());
    return String(block.text || '')
        .split('\n')
        .map((line) => line.match(/^\s*-\s*\[([ xX])\]\s*(.*)$/))
        .filter((m) => m && m[2].trim())
        .map((m) => ({ text: m[2], checked: m[1].toLowerCase() === 'x' }));
};
const todoTexts = (block, keep = () => true) => todoItems(block).filter(keep).map((item) => String(item.text).trim());

// A rich text field (text, quote, callout) as plain text: formatting dropped, line breaks kept.
const richPlainText = (html) => {
    const text = String(html ?? '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&')
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    return text || null;
};
// Text for a rich field: shown as typed, each line break kept. Always wrapped in a paragraph, so
// the widget reads it as HTML (escaped once) and never as Markdown or plain text.
const richHtml = (text) => `<p>${String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`;

const listItems = (block) =>
    String(block.text ?? '')
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean);

// A list item as a widget stores it: text on one line.
const itemText = (item) => (typeof item === 'number' ? String(Math.round(item * 1e6) / 1e6) : String(item)).replace(/\s*\n\s*/g, ' ').trim();
const textItems = (value) => value.map(itemText).filter(Boolean);
const isTextItems = (value) => value.every((item) => typeof item === 'number' || typeof item === 'string');

// Stars to one decimal place (3.5 shows three and a half stars), kept between 0 and 5.
const ratingStars = (value) => Math.max(0, Math.min(5, Math.round((Number(value) || 0) * 10) / 10));

// The values and labels drawn: a chart's points, value N with label N.
const chartValues = (block) => chartPoints(block).map((p) => p.value);
const chartLabels = (block) => chartPoints(block).map((p) => p.label);
const chartNumber = (n) => String(Math.round(n * 1e6) / 1e6);
// Time left until a countdown's date and time, in whole units (negative once it has passed), or
// null when no date is set.
const countdownLeft = (block, now, unit) => {
    const target = block.dateTime ? new Date(block.dateTime).getTime() : NaN;
    return Number.isNaN(target) ? null : Math.floor((target - now) / unit);
};

// A voice memo's length in seconds, or null before anything is recorded.
const voiceSeconds = (block) => {
    const seconds = Number(block.duration);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
};

// The time now on each of a world clock's clocks, in the order shown: [{ hour, minute }].
const clockTimes = (block, now) =>
    (Array.isArray(block.clocks) ? block.clocks : [])
        .map((clock) => {
            try {
                const parts = new Intl.DateTimeFormat('en-US', { timeZone: clock?.zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
                const get = (type) => parts.find((part) => part.type === type)?.value;
                return clock?.zone ? { hour: Number(get('hour')) % 24, minute: Number(get('minute')), day: `${get('year')}-${get('month')}-${get('day')}` } : null;
            } catch (error) {
                return null;
            }
        })
        .filter(Boolean);

export const CALLOUT_KINDS = ['info', 'tip', 'warning', 'danger', 'idea'];
// The languages a code widget colours (noteUtils' CODE_LANGUAGES; noteUtils reads this file, so
// it is not imported from there; scripts/test-firescript.mjs checks the two agree).
export const CODE_LANGUAGE_OPTIONS = ['plain', 'javascript', 'python', 'java', 'cpp'];
// A milestone's stored status, as a status widget writes it, and back.
const MILESTONE_STATUS = { pending: 'Not started', 'in-progress': 'In progress', completed: 'Done' };
const MILESTONE_STORED = { 'not started': 'pending', 'in progress': 'in-progress', done: 'completed' };
const milestoneStored = (status) => (typeof status === 'string' ? MILESTONE_STORED[status.trim().toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ')] : null);
const trimmedText = (value) => String(value ?? '').trim() || null;

// Each world clock as (label, city, hour, minute, date) fields: its label ("" when it has none), the city
// its zone names, the time there now and the date there now.
const clockRows = (block, now) =>
    (Array.isArray(block.clocks) ? block.clocks : [])
        .map((clock) => {
            const [time] = clockTimes({ clocks: [clock] }, now);
            const city = String(clock?.zone || '').split('/').pop().replace(/_/g, ' ');
            return time ? makeRecord({ label: String(clock?.label ?? '').trim(), city, hour: time.hour, minute: time.minute, date: storedDate(time.day) }) : null;
        })
        .filter(Boolean);

// The time left until a countdown's moment, split as the widget shows it: whole days, then the
// hours, minutes and seconds past them. All 0 once it has passed; null with no date.
const countdownParts = (block, now) => {
    const target = block.dateTime ? new Date(block.dateTime).getTime() : NaN;
    if (Number.isNaN(target)) return null;
    let left = Math.max(0, Math.floor((target - now) / SECOND_MS));
    const parts = [86400, 3600, 60, 1].map((size) => {
        const part = Math.floor(left / size);
        left -= part * size;
        return part;
    });
    const [days, hours, minutes, seconds] = parts;
    return makeRecord({ days, hours, minutes, seconds });
};

// The longest run of days ticked in a row, in any month.
const longestRun = (keys) => {
    let best = 0;
    let run = 0;
    let previous = null;
    keys.forEach((key) => {
        const day = new Date(`${key}T12:00:00`);
        run = previous !== null && Math.round((day - previous) / DAY_MS) === 1 ? run + 1 : 1;
        best = Math.max(best, run);
        previous = day;
    });
    return best;
};

// A map's pins as (label, latitude, longitude, url) structs, in the order they were dropped. The
// url opens the place on OpenStreetMap, as the widget's own link does.
const mapPins = (block) =>
    (Array.isArray(block.pins) ? block.pins : [])
        .filter((pin) => pin && Number.isFinite(Number(pin.lat)) && Number.isFinite(Number(pin.lng)))
        .map((pin) => {
            const [lat, lng] = [Number(pin.lat), Number(pin.lng)];
            return makeRecord({ label: String(pin.label ?? '').trim(), latitude: lat, longitude: lng, url: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}` });
        });

// A label as a chart stores it: text, with commas (which separate labels) turned to spaces.
const chartLabelText = (item) => (typeof item === 'number' ? chartNumber(item) : String(item)).replace(/,/g, ' ').trim();

// The day of a stored date ("2026-12-25", or a countdown's "2026-12-25T09:00"), or null when unset
// or unreadable. Expressions see only the day.
const storedDate = (text) => parseDateText(String(text ?? '').trim().slice(0, 10)) || null;

const habitDates = (block) => habitDoneKeys(habitDays(block)).map(storedDate).filter(Boolean);

// Every kept day of a habit as a (date, done, note) struct, earliest first.
const habitHistory = (block) => {
    const days = habitDays(block);
    return Object.keys(days)
        .sort()
        .map((key) => [storedDate(key), days[key]])
        .filter(([date]) => date)
        .map(([date, day]) => makeRecord({ date, done: Boolean(day.done), note: String(day.note ?? '').trim() }));
};

// Every stored session of a time log as a (date, minutes, note) struct, earliest first.
const timeLogEntries = (block) =>
    timeLogSessions(block).map((s) => makeRecord({ date: storedDate(sessionDay(s)), minutes: toMinutes(s.ms), note: s.note.trim() }));

// A struct taken by an input, as { field: value }: its fields, with a missing note as "". A
// (date, x, note) triple, the shape these inputs took before structs, is read the same way.
const entryOf = (item, second) => {
    if (isTuple(item) && item.items.length === 3) return { date: item.items[0], [second]: item.items[1], note: item.items[2] };
    if (isRecord(item)) return { note: '', ...item.fields };
    return null;
};
const entriesOf = (value, second) => value.map((item) => entryOf(item, second));
const isEntryList = (value, second, kind) =>
    entriesOf(value, second).every((entry) => entry && typeOf(entry.date) === 'date' && typeof entry[second] === kind && typeof entry.note === 'string');

// A list of (date, minutes, note) structs, as a time log's sessions take it (the note may be left out).
const isSessionList = (value) => isEntryList(value, 'minutes', 'number');

// A list of (date, done, note) structs, as a habit's history takes it (the note may be left out).
const isHabitHistory = (value) => isEntryList(value, 'done', 'boolean');

const timelineEvents = (block) => (Array.isArray(block.timelineEvents) ? block.timelineEvents : []).filter((ev) => ev && (String(ev.title || '').trim() || ev.date || String(ev.desc || '').trim()));
// The dated milestones, in the order shown, as structs.
const timelineMilestones = (block) =>
    timelineEvents(block)
        .map((ev) => ({ date: storedDate(ev.date), title: String(ev.title ?? '').trim(), description: String(ev.desc ?? '').trim(), status: MILESTONE_STATUS[ev.status] || 'Not started' }))
        .filter(({ date }) => date)
        .map((fields) => makeRecord(fields));

// A milestone a link gives: a struct of date and title, with description and status if it likes.
const milestoneOf = (item) => (isRecord(item) ? { description: '', status: null, ...item.fields } : null);
const isMilestoneList = (value) =>
    value.every((item) => {
        const m = milestoneOf(item);
        return m && typeOf(m.date) === 'date' && typeof m.title === 'string' && typeof m.description === 'string' && (m.status === null || Boolean(milestoneStored(m.status)));
    });

// A flashcard a link gives: a struct of front and back.
const isCardList = (value) => value.every((item) => isRecord(item) && typeof item.fields.front === 'string' && typeof item.fields.back === 'string');

// A pin a link gives: a struct of latitude and longitude, with a label if it likes (a url, as the
// pins output gives, is ignored).
const pinOf = (item) => (isRecord(item) ? { label: '', ...item.fields } : null);
const isPinList = (value) =>
    value.every((item) => {
        const pin = pinOf(item);
        return pin && typeof pin.label === 'string' && typeof pin.latitude === 'number' && typeof pin.longitude === 'number' && Math.abs(pin.latitude) <= 90 && Math.abs(pin.longitude) <= 180;
    });
const round6 = (n) => Math.round(n * 1e6) / 1e6;

const flashcardList = (block) => (Array.isArray(block.cards) ? block.cards : []);
const colorName = (block) => (COLOR_OPTIONS.includes(block.color) ? block.color : 'default');

// Status widgets store their label; anything unknown shows as In progress, as the widget does.
const statusOf = (block) => matchOption(STATUS_OPTIONS, block.status || '') || 'In progress';

const pickerOptions = (block) =>
    String(block.pickerOptions ?? '')
        .split('\n')
        .map((option) => option.trim())
        .filter(Boolean);

const flashcardPairs = (block) =>
    (Array.isArray(block.cards) ? block.cards : [])
        .map((card) => [String(card?.front ?? '').trim(), String(card?.back ?? '').trim()])
        .filter(([front, back]) => front || back)
        .map(([front, back]) => makeRecord({ front, back }));

// How far along a checklist or timeline is: done, total and the share done (0 when empty).
const progressOf = (total, done) => makeRecord({ done, total, percent: total ? (done / total) * 100 : 0 });

/* ---------- outputs: what a widget offers ---------- */

export const WIDGET_OUTPUTS = {
    text: {
        text: { type: 'text', description: 'The text, without its formatting (line breaks are kept). No value when it is empty.', input: 'text', get: (block) => richPlainText(block.text) },
    },
    heading: {
        text: { type: 'text', description: 'The heading. No value when it is empty.', input: 'text', get: (block) => trimmedText(block.text || block.label) },
    },
    quote: {
        text: { type: 'text', description: 'The quote, without its formatting (line breaks are kept). No value when it is empty.', input: 'text', get: (block) => richPlainText(block.text) },
        author: { type: 'text', description: 'Who said it. No value when it is empty.', input: 'author', get: (block) => trimmedText(block.author) },
    },
    callout: {
        text: { type: 'text', description: 'The callout\'s text, without its formatting (line breaks are kept). No value when it is empty.', input: 'text', get: (block) => richPlainText(block.text) },
        kind: { type: 'text', description: 'The callout\'s kind: "info", "tip", "warning", "danger" or "idea".', input: 'kind', get: (block) => (CALLOUT_KINDS.includes(block.calloutType) ? block.calloutType : 'info') },
    },
    code: {
        text: { type: 'text', description: 'The code, as typed. No value when it is empty.', input: 'text', get: (block) => (String(block.text ?? '').trim() ? String(block.text) : null) },
        language: { type: 'text', description: 'The language the code is coloured as: "plain", "javascript", "python", "java" or "cpp".', input: 'language', get: (block) => (CODE_LANGUAGE_OPTIONS.includes(block.language) ? block.language : 'plain') },
    },
    equation: {
        text: { type: 'text', description: 'The equation as typed, in LaTeX. No value when it is empty.', input: 'text', get: (block) => trimmedText(block.text) },
    },
    list: {
        items: { type: 'list', item: 'text', description: 'The items, as a list of text from top to bottom (empty lines are skipped).', input: 'items', get: (block) => listItems(block) },
    },
    todo: {
        entries: {
            type: 'list',
            item: 'Task',
            description: 'Every item as a struct: its text, and whether it is ticked off (done). From top to bottom; empty lines are skipped.',
            input: 'items',
            get: (block) => todoItems(block).filter((item) => String(item.text ?? '').trim()).map((item) => makeRecord({ text: String(item.text).trim(), done: Boolean(item.checked) })),
        },
        progress: {
            type: 'Progress',
            tuple: ['done', 'total'],
            description: 'How far along the list is: items ticked off (done), items in it (total), and the share ticked off, 0–100 (percent; 0 when the list is empty).',
            input: 'items',
            get: (block) => progressOf(todoItems(block).length, todoItems(block).filter((item) => item.checked).length),
        },
    },
    habit: {
        days: {
            type: 'number',
            description: 'Days ticked in the month the widget shows.',
            input: 'history',
            get: (block, { now }) => {
                const month = block.habitMonth || currentMonth(now);
                return habitDoneKeys(habitDays(block)).filter((key) => key.startsWith(`${month}-`)).length;
            },
        },
        streak: {
            type: 'number',
            description: 'Days ticked in a row, up to today (or up to yesterday, if today is not ticked yet).',
            input: 'history',
            get: (block, { now }) => {
                const done = new Set(habitDoneKeys(habitDays(block)));
                const day = new Date(now);
                if (!done.has(dayKey(day))) day.setDate(day.getDate() - 1);
                let streak = 0;
                while (done.has(dayKey(day)) && streak < 3660) {
                    streak += 1;
                    day.setDate(day.getDate() - 1);
                }
                return streak;
            },
        },
        month: { type: 'date', description: 'The first day of the month the widget shows.', get: (block, { now }) => storedDate(`${block.habitMonth || currentMonth(now)}-01`) },
        best_streak: { type: 'number', description: 'The most days ever ticked in a row, in any month.', input: 'history', get: (block) => longestRun(habitDoneKeys(habitDays(block))) },
        history: {
            type: 'list',
            item: 'HabitDay',
            description: 'Every day that is ticked or has a note, as a struct: the date, whether it is ticked (done) and its note ("" when it has none). Earliest first.',
            input: 'history',
            get: (block) => habitHistory(block),
        },
    },
    time_log: {
        running: { type: 'boolean', description: 'Whether a session is running now.', input: 'sessions', get: (block) => Boolean(timeLogStartedAt(block)) },
        elapsed: { type: 'number', description: 'Seconds in the running session; 0 when none is running.', input: 'sessions', get: (block, { now }) => Math.floor(timeLogRunningMs(block, now) / SECOND_MS) },
        today: { type: 'number', description: 'Minutes logged today, the running session included, to 1 decimal place.', input: 'sessions', get: (block, { now }) => toMinutes(timeLogTodayMs(block, now)) },
        week: { type: 'number', description: 'Minutes logged in the last 7 days (today included), the running session included, to 1 decimal place.', input: 'sessions', get: (block, { now }) => toMinutes(timeLogWeekMs(block, now)) },
        total: { type: 'number', description: 'Minutes logged in every session, the running one included, to 1 decimal place.', input: 'sessions', get: (block, { now }) => toMinutes(timeLogMsSince(block, now)) },
        sessions: {
            type: 'list',
            item: 'Session',
            description: 'Every finished session as a struct: the day it began (date), its length in minutes and its note ("" when it has none). Earliest first.',
            input: 'sessions',
            get: (block) => timeLogEntries(block),
        },
        days: {
            type: 'list',
            item: 'LoggedDay',
            description: 'Each day that has time logged, as a struct: the date and the minutes logged that day, the running session included. Earliest first.',
            input: 'sessions',
            get: (block, { now }) => timeLogDays(block, now).map(({ day, ms }) => makeRecord({ date: storedDate(day), minutes: toMinutes(ms) })),
        },
    },
    toggle: {
        on: { type: 'boolean', description: 'Whether the toggle is on.', input: 'on', get: (block) => Boolean(block.toggleOn) },
        state: {
            type: 'text',
            description: 'The name of the state the toggle is in: what it was renamed to, else "On" or "Off".',
            input: 'on',
            get: (block) => String((block.toggleOn ? block.toggleOnLabel : block.toggleOffLabel) || '').trim() || (block.toggleOn ? 'On' : 'Off'),
        },
    },
    countdown: {
        date: { type: 'date', description: 'The day counted down to. No value until a date is set.', input: 'date', get: (block) => storedDate(block.dateTime) },
        seconds: {
            type: 'number',
            description: 'Whole seconds left until the date and time; negative once it has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => countdownLeft(block, now, SECOND_MS),
        },
        time: {
            type: 'TimeOfDay',
            description: 'The time of day counted down to, as a struct of hour (0–23) and minute. No value until a date is set.',
            input: 'date',
            get: (block) => {
                const match = /T(\d{1,2}):(\d{2})/.exec(String(block.dateTime ?? ''));
                if (!storedDate(block.dateTime)) return null;
                return makeRecord(match ? { hour: Number(match[1]), minute: Number(match[2]) } : { hour: 0, minute: 0 });
            },
        },
        left: {
            type: 'TimeLeft',
            description: 'The time left as the widget shows it, as a struct: whole days, then the hours, minutes and seconds past them. All 0 once the moment has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => countdownParts(block, now),
        },
        passed: {
            type: 'boolean',
            description: 'Whether the moment has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => {
                const target = block.dateTime ? new Date(block.dateTime).getTime() : NaN;
                return Number.isNaN(target) ? null : target <= now;
            },
        },
    },
    world_clock: {
        times: {
            type: 'list',
            item: 'ClockTime',
            description: 'Each clock as a struct, in the order shown: its label ("" when it has none), the city its time zone names, the time there now (hour 0–23, minute) and the date there now.',
            get: (block, { now }) => clockRows(block, now),
        },
    },
    map: {
        pins: {
            type: 'list',
            item: 'Pin',
            description: 'Each pin as a struct, in the order dropped: its label ("" when it has none), latitude, longitude, and a url that opens the place on OpenStreetMap.',
            input: 'pins',
            get: (block) => mapPins(block),
        },
    },
    sketch: {
        strokes: { type: 'number', description: 'Strokes and shapes drawn on the sketch.', get: (block) => (Array.isArray(block.strokes) ? block.strokes.length : 0) },
    },
    voice: {
        recorded: { type: 'date', description: 'The day it was recorded. No value until something is recorded.', get: (block) => (voiceSeconds(block) === null ? null : storedDate(block.recordedAt)) },
        seconds: { type: 'number', description: 'The recording\'s length in whole seconds. No value until something is recorded.', get: (block) => (voiceSeconds(block) === null ? null : Math.round(voiceSeconds(block))) },
        minutes: { type: 'number', description: 'The recording\'s length in minutes (1.5 is a minute and a half). No value until something is recorded.', get: (block) => (voiceSeconds(block) === null ? null : Math.round((voiceSeconds(block) / 60) * 100) / 100) },
    },
    link: {
        text: { type: 'text', description: 'The link\'s text. No value when it has none.', input: 'text', get: (block) => trimmedText(block.label) },
        url: { type: 'text', description: 'The address linked to. No value until one is set.', input: 'url', get: (block) => trimmedText(block.url) },
    },
    image: {
        url: { type: 'text', description: 'The image\'s address. No value until one is set.', input: 'url', get: (block) => trimmedText(block.url) },
        caption: { type: 'text', description: 'The image\'s caption. No value when it has none.', input: 'caption', get: (block) => trimmedText(block.alt) },
    },
    counter: {
        value: { type: 'number', description: 'The count shown.', input: 'value', get: (block) => Number(block.counterValue) || 0 },
        step: { type: 'number', description: 'How much + and − change the count.', get: (block) => Number(block.counterStep) || 1 },
    },
    progress: {
        percent: { type: 'number', description: 'The bar\'s percentage, 0–100.', input: 'percent', get: (block) => Math.max(0, Math.min(100, Number(block.value) || 0)) },
    },
    rating: {
        stars: { type: 'number', description: 'Stars given, 0–5.', input: 'stars', get: (block) => ratingStars(block.rating) },
    },
    status: {
        state: { type: 'text', description: 'The status: "Not started", "In progress", "Blocked" or "Done".', input: 'state', get: (block) => statusOf(block) },
    },
    chart: {
        target: { type: 'number', description: 'The target line\'s value. No value until a target is set.', input: 'target', get: (block) => chartTarget(block) },
        axes: {
            type: 'Axes',
            description: 'The axis titles, as a struct: x across, y up ("" when missing).',
            get: (block) => makeRecord({ x: String(block.chartXAxis ?? '').trim(), y: String(block.chartYAxis ?? '').trim() }),
        },
        points: {
            type: 'list',
            item: 'Point',
            description: 'Each value drawn, as a struct of its label ("" when it has none) and value.',
            input: 'values',
            get: (block) => chartPoints(block).map((point) => makeRecord({ label: point.label, value: point.value })),
        },
    },
    picker: {
        choice: { type: 'text', description: 'The option last picked. No value until one is picked.', get: (block) => String(block.pickerChoice ?? '').trim() || null },
        options: { type: 'list', item: 'text', description: 'The options, as a list of text.', input: 'options', get: (block) => pickerOptions(block) },
    },
    flashcards: {
        cards: { type: 'number', description: 'Cards in the deck.', input: 'pairs', get: (block) => flashcardList(block).length },
        pairs: {
            type: 'list',
            item: 'Card',
            description: 'Each card as a struct of its front and back (blank cards are skipped).',
            input: 'pairs',
            get: (block) => flashcardPairs(block),
        },
        current: {
            type: 'Card',
            description: 'The card showing now, as a struct of its front and back. No value when the deck is empty.',
            input: 'pairs',
            get: (block) => {
                const cards = flashcardList(block);
                const card = cards[Math.max(0, Math.min(cards.length - 1, Number(block.cardIndex) || 0))];
                return card ? makeRecord({ front: String(card.front ?? '').trim(), back: String(card.back ?? '').trim() }) : null;
            },
        },
        index: {
            type: 'number',
            description: 'Where the card showing now is in the deck, counting from 0. No value when the deck is empty.',
            input: 'pairs',
            get: (block) => {
                const cards = flashcardList(block);
                return cards.length ? Math.max(0, Math.min(cards.length - 1, Number(block.cardIndex) || 0)) : null;
            },
        },
    },
    date: {
        date: { type: 'date', description: 'The date shown. No value until a date is set.', input: 'date', get: (block) => storedDate(block.date) },
    },
    timeline: {
        progress: {
            type: 'Progress',
            description: 'How far along the timeline is: milestones marked done (done), milestones in it, dated or not (total), and the share done, 0–100 (percent; 0 when it is empty).',
            input: 'milestones',
            get: (block) => progressOf(timelineEvents(block).length, timelineEvents(block).filter((ev) => ev.status === 'completed').length),
        },
        milestones: {
            type: 'list',
            item: 'Milestone',
            description: 'Each dated milestone as a struct, in the order shown: its date, title, description ("" when missing) and status ("Not started", "In progress" or "Done", as a status widget writes it). Milestones without a date are skipped.',
            input: 'milestones',
            get: (block) => timelineMilestones(block),
        },
        // Not next: that name once gave the date alone, and a formula naming it still means that.
        upcoming: {
            type: 'Milestone',
            description: 'The milestone not done yet with the earliest date (the first shown, of two on one day), as a struct like a milestones item. No value once every dated one is done.',
            input: 'milestones',
            get: (block) =>
                timelineMilestones(block)
                    .filter((m) => m.fields.status !== 'Done')
                    .reduce((best, m) => (!best || dateText(m.fields.date) < dateText(best.fields.date) ? m : best), null),
        },
    },
};

// Every widget that has a colour gives it, as the built-in enum Color (Color.DEFAULT when none is set).
export const COLOR_OUTPUT = {
    type: 'Color',
    description: 'The widget\'s colour, a constant of the built-in enum Color: Color.DEFAULT when none is set.',
    input: 'color',
    get: (block) => {
        const name = colorName(block).toUpperCase();
        return makeEnum('Color', name, BUILTIN_ENUMS.Color.indexOf(name));
    },
};

/** The outputs a widget type offers, by name: its own, and its colour when it has one. */
export const outputsOf = (type) => (canHaveColor(type) ? { ...(WIDGET_OUTPUTS[type] || {}), color: COLOR_OUTPUT } : WIDGET_OUTPUTS[type] || {});

// A table offers each column, named by its header, as a list of its cells' text. Everything a
// table gives is text, numbers included, so a column's items are always of one type; numbers
// reads them as numbers.
export const TABLE_COLUMN_OUTPUT = {
    type: 'list',
    item: 'text',
    description: 'One output per column, named by its header: its cells\' text, as a list of text from top to bottom (numbers too: "2", not 2). Empty cells are skipped. Use the numbers function to work with them as numbers.',
};

export const tableColumns = (block) => {
    const rows = Array.isArray(block.rows) ? block.rows : [];
    const header = rows[0] || [];
    return header
        .map((cell, index) => ({ name: stripTags(cell), index }))
        .filter((column) => column.name)
        .map((column) => ({
            ...column,
            values: rows
                .slice(1)
                .map((row) => cellValue(row?.[column.index] ?? ''))
                .filter((value) => value !== null),
        }));
};

/** The outputs a block offers: [{ name, type }], each type as FireScript writes it ("string list"). */
export const listOutputs = (block) => {
    if (!block) return [];
    if (block.type === 'table') return tableColumns(block).map((column) => ({ name: column.name, type: outputType(TABLE_COLUMN_OUTPUT) }));
    return Object.entries(outputsOf(block.type)).map(([name, spec]) => ({ name, type: outputType(spec) }));
};

/* ---------- inputs: what can be linked ---------- */

export const STATUS_OPTIONS = ['Not started', 'In progress', 'Blocked', 'Done'];
export const COLOR_OPTIONS = ['default', 'red', 'amber', 'green', 'blue', 'violet'];

const matchOption = (options, value) => {
    const wanted = String(value).trim().toLowerCase().replace(/[-_]/g, ' ');
    return options.find((option) => option.toLowerCase() === wanted);
};

export const LINKABLE_INPUTS = {
    text: {
        text: {
            accepts: 'text',
            description: 'The text: any text, shown without formatting. Line breaks are kept. While linked, it can\'t be typed in.',
            read: (block) => richPlainText(block.text) ?? '',
            apply: (value) => ({ text: richHtml(value) }),
        },
    },
    heading: {
        text: {
            accepts: 'text',
            description: 'The heading: any text. While linked, it can\'t be typed in.',
            read: (block) => trimmedText(block.text || block.label) ?? '',
            apply: (value) => ({ text: value }),
        },
    },
    quote: {
        text: {
            accepts: 'text',
            description: 'The quote: any text, shown without formatting. Line breaks are kept. While linked, it can\'t be typed in; the author still can.',
            read: (block) => richPlainText(block.text) ?? '',
            apply: (value) => ({ text: richHtml(value) }),
        },
        author: {
            accepts: 'text',
            description: 'Who said it: any text. While linked, it can\'t be typed in.',
            read: (block) => trimmedText(block.author) ?? '',
            apply: (value) => ({ author: value.trim() }),
        },
    },
    callout: {
        text: {
            accepts: 'text',
            description: 'The callout\'s text: any text, shown without formatting. Line breaks are kept. While linked, it can\'t be typed in.',
            read: (block) => richPlainText(block.text) ?? '',
            apply: (value) => ({ text: richHtml(value) }),
        },
        kind: {
            accepts: 'option',
            options: CALLOUT_KINDS,
            optionKey: (option) => `admin.notesSection.calloutTypes.${option}`,
            description: 'The callout\'s kind: one of "info", "tip", "warning", "danger", "idea" (case does not matter). While linked, it can\'t be changed by hand.',
            read: (block) => (CALLOUT_KINDS.includes(block.calloutType) ? block.calloutType : 'info'),
            apply: (value) => ({ calloutType: matchOption(CALLOUT_KINDS, value) }),
            check: (value) => Boolean(matchOption(CALLOUT_KINDS, value)),
        },
    },
    code: {
        text: {
            accepts: 'text',
            description: 'The code: any text, shown as written. While linked, it can\'t be typed in.',
            read: (block) => String(block.text ?? ''),
            apply: (value) => ({ text: value }),
        },
        language: {
            accepts: 'option',
            options: CODE_LANGUAGE_OPTIONS,
            optionKey: (option) => `admin.notesSection.codeLanguages.${option}`,
            description: 'The language the code is coloured as: one of "plain", "javascript", "python", "java", "cpp" (case does not matter). While linked, it can\'t be changed by hand.',
            read: (block) => (CODE_LANGUAGE_OPTIONS.includes(block.language) ? block.language : 'plain'),
            apply: (value) => ({ language: matchOption(CODE_LANGUAGE_OPTIONS, value) }),
            check: (value) => Boolean(matchOption(CODE_LANGUAGE_OPTIONS, value)),
        },
    },
    equation: {
        text: {
            accepts: 'text',
            description: 'The equation, in LaTeX: "\\frac{a}{b}" shows as a fraction. While linked, it can\'t be typed in.',
            read: (block) => String(block.text ?? ''),
            apply: (value) => ({ text: value }),
        },
    },
    list: {
        items: {
            accepts: 'list',
            itemType: 'text',
            description: 'The items: a list of text or numbers, one item each (line breaks in an item become spaces; empty items are left out). While linked, items can\'t be typed in, added or removed.',
            read: (block) => listItems(block),
            apply: (value) => ({ text: textItems(value).join('\n') }),
            check: isTextItems,
        },
    },
    todo: {
        items: {
            accepts: 'list',
            itemType: 'text',
            description: 'The items: a list of text or numbers, one item each (empty items are left out). Ticks stay with an item\'s text, so an item keeps its tick while it is in the list. While linked, items can still be ticked but not typed in, added or removed.',
            read: (block) => todoTexts(block),
            // Ticks are kept by text (case and spacing ignored): the stored list remembers them.
            apply: (value, block) => {
                const stored = Array.isArray(block.todos) ? block.todos : todoItems(block);
                const key = (text) => String(text ?? '').trim().toLowerCase();
                const used = new Set();
                const todos = textItems(value).map((text, index) => {
                    const match = stored.find((item, at) => !used.has(at) && key(item.text) === key(text));
                    const at = match ? stored.indexOf(match) : -1;
                    if (at >= 0) used.add(at);
                    return { id: match?.id || `linked-${index}`, text, checked: Boolean(match?.checked) };
                });
                return { todos };
            },
            check: isTextItems,
        },
    },
    habit: {
        history: {
            accepts: 'list',
            itemType: 'HabitDay',
            description: 'The whole habit: a list of structs, one per day, such as [(date = date "2026-12-11", done = true, note = "5 km")]; the note may be left out. Days not in the list are not ticked and have no note; a later entry for the same day wins. While linked, days can\'t be ticked or noted by hand.',
            read: (block) => habitHistory(block),
            apply: (value, block) => {
                const days = {};
                entriesOf(value, 'done').forEach(({ date, done, note }) => {
                    days[dateText(date)] = { done, note };
                });
                return { ...habitDaysChanges(days), habitMonth: block.habitMonth };
            },
            check: isHabitHistory,
        },
    },
    time_log: {
        sessions: {
            accepts: 'list',
            itemType: 'Session',
            description: 'The whole log: a list of structs, one per session, such as [(date = date "2026-12-11", minutes = 25, note = "chapter 3")]; the note may be left out. Sessions with 0 minutes or less are left out. While linked, the log can\'t be started, stopped or edited by hand.',
            read: (block) => timeLogEntries(block),
            apply: (value) => timeLogFromDays(entriesOf(value, 'minutes').map(({ date, minutes, note }) => ({ day: dateText(date), minutes, note }))),
            check: isSessionList,
        },
    },
    toggle: {
        on: {
            accepts: 'boolean',
            description: 'Whether the toggle is on: true or false. While linked, it can\'t be flipped by hand.',
            read: (block) => Boolean(block.toggleOn),
            apply: (value) => ({ toggleOn: value }),
        },
    },
    picker: {
        options: {
            accepts: 'list',
            itemType: 'text',
            description: 'The options: a list of text or numbers, one option each (empty ones are left out). Pick still chooses among them. While linked, options can\'t be typed in, added or removed.',
            read: (block) => pickerOptions(block),
            apply: (value) => ({ pickerOptions: textItems(value).join('\n') }),
            check: isTextItems,
        },
    },
    link: {
        text: {
            accepts: 'text',
            description: 'The link\'s text: any text.',
            read: (block) => trimmedText(block.label),
            apply: (value) => ({ label: value }),
        },
        url: {
            accepts: 'text',
            description: 'The address linked to: text such as "https://example.com" (an address without https:// gets it).',
            read: (block) => trimmedText(block.url),
            apply: (value) => ({ url: value.trim() }),
        },
    },
    image: {
        url: {
            accepts: 'text',
            description: 'The image\'s address: text such as "https://example.com/photo.jpg".',
            read: (block) => trimmedText(block.url),
            apply: (value) => ({ url: value.trim() }),
        },
        caption: {
            accepts: 'text',
            description: 'The image\'s caption: any text.',
            read: (block) => trimmedText(block.alt),
            apply: (value) => ({ alt: value }),
        },
    },
    date: {
        date: {
            accepts: 'date',
            description: 'The date shown.',
            read: (block) => storedDate(block.date),
            apply: (value) => ({ date: dateText(value) }),
        },
    },
    countdown: {
        date: {
            accepts: 'date',
            description: 'The day counted down to, from its midnight.',
            read: (block) => storedDate(block.dateTime),
            apply: (value) => ({ dateTime: `${dateText(value)}T00:00` }),
        },
    },
    progress: {
        percent: {
            accepts: 'number',
            description: 'The bar\'s percentage, rounded to 1 decimal place (39.2) and kept between 0 and 100.',
            read: (block) => Number(block.value) || 0,
            apply: (value) => ({ value: Math.max(0, Math.min(100, Math.round(value * 10) / 10)) }),
        },
    },
    counter: {
        value: {
            accepts: 'number',
            description: 'The count shown, rounded to 2 decimal places. While linked, the + and − buttons are hidden.',
            read: (block) => Number(block.counterValue) || 0,
            apply: (value) => ({ counterValue: Math.round(value * 100) / 100 }),
        },
    },
    rating: {
        stars: {
            accepts: 'number',
            description: 'Stars given, rounded to 1 decimal place and kept between 0 and 5; a part of a star shows as a part-filled star (3.5 is three and a half).',
            read: (block) => ratingStars(block.rating),
            apply: (value) => ({ rating: ratingStars(value) }),
        },
    },
    chart: {
        values: {
            accepts: 'list',
            itemType: 'number',
            description: `The chart's values: a list of numbers, value N going with label N (the first ${CHART_MAX_POINTS} are drawn).`,
            read: (block) => chartValues(block),
            apply: (value) => ({ chartValues: value.map(chartNumber).join(', ') }),
            check: (value) => value.every((item) => typeof item === 'number'),
        },
        labels: {
            accepts: 'list',
            itemType: 'text',
            description: 'The chart\'s labels: a list of text or numbers, label N going with value N. Commas in a label become spaces.',
            read: (block) => chartLabels(block),
            apply: (value) => ({ chartLabels: value.map(chartLabelText).join(', ') }),
            check: (value) => value.every((item) => typeof item === 'number' || typeof item === 'string'),
        },
        target: {
            accepts: 'number',
            description: 'A target drawn as a dashed line across a bar, line or area chart.',
            read: (block) => chartTarget(block),
            apply: (value) => ({ chartTarget: chartNumber(value) }),
        },
    },
    flashcards: {
        pairs: {
            accepts: 'list',
            itemType: 'Card',
            description: 'The deck: a list of structs, one per card, such as [(front = "hola", back = "hello")]. While linked, cards can still be flipped and stepped through, but not edited, added or removed.',
            read: (block) => flashcardPairs(block),
            apply: (value) => ({ cards: value.map((item) => ({ front: item.fields.front, back: item.fields.back })) }),
            check: isCardList,
        },
    },
    timeline: {
        milestones: {
            accepts: 'list',
            itemType: 'Milestone',
            description: 'The milestones: a list of structs, in order, such as [(date = date "2026-12-20", title = "Draft")]. The description may be left out, and so may the status ("Not started", "In progress" or "Done", case does not matter): without one, a milestone keeps the status set by hand on the milestone of that title, and its dot can still be clicked. While linked, milestones can\'t be typed in, added or removed.',
            read: (block) => timelineMilestones(block),
            // Statuses set by hand are kept by title (case and spacing ignored), as a checklist keeps its ticks.
            apply: (value, block) => {
                const stored = Array.isArray(block.timelineEvents) ? block.timelineEvents : [];
                const key = (text) => String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
                const used = new Set();
                const timelineEvents = value.map((item, index) => {
                    const m = milestoneOf(item);
                    const at = stored.findIndex((ev, i) => !used.has(i) && ev && key(ev.title) === key(m.title));
                    if (at >= 0) used.add(at);
                    const match = at >= 0 ? stored[at] : null;
                    const given = m.status !== null;
                    return {
                        id: match?.id || `linked-m-${index}`,
                        date: dateText(m.date),
                        title: m.title.trim(),
                        desc: m.description.trim(),
                        status: given ? milestoneStored(m.status) : MILESTONE_STATUS[match?.status] ? match.status : 'pending',
                        ...(given ? { statusFromLink: true } : {}),
                    };
                });
                return { timelineEvents };
            },
            check: isMilestoneList,
        },
    },
    map: {
        pins: {
            accepts: 'list',
            itemType: 'Pin',
            description: 'The pins: a list of structs, such as [(label = "Home", latitude = 12.97, longitude = 77.59)]; the label may be left out, and a url (as the pins output gives) is ignored. Latitude is between -90 and 90, longitude between -180 and 180. While linked, pins can\'t be dropped, moved, renamed or removed.',
            read: (block) => mapPins(block),
            apply: (value, block) => {
                const stored = Array.isArray(block.pins) ? block.pins : [];
                return {
                    pins: value.map((item, index) => {
                        const pin = pinOf(item);
                        return { id: stored[index]?.id || `linked-pin-${index}`, label: pin.label.trim(), lat: round6(pin.latitude), lng: round6(pin.longitude) };
                    }),
                };
            },
            check: isPinList,
        },
    },
    status: {
        state: {
            accepts: 'option',
            options: STATUS_OPTIONS,
            optionKey: (option) => `admin.notesSection.widgetsDetail.${{ 'Not started': 'notStarted', 'In progress': 'inProgress', Blocked: 'blocked', Done: 'done' }[option]}`,
            description: 'One of "Not started", "In progress", "Blocked", "Done" (case does not matter).',
            read: (block) => block.status || 'In progress',
            apply: (value) => ({ status: matchOption(STATUS_OPTIONS, value) }),
            check: (value) => Boolean(matchOption(STATUS_OPTIONS, value)),
        },
    },
};

// Every widget that has a colour can take it from a link: a constant of the built-in enum Color,
// Color.GREEN, whose names are the colours in capitals.
export const COLOR_INPUT = {
    accepts: 'color',
    options: COLOR_OPTIONS,
    optionKey: (option) => `admin.notesSection.widgetColors.${option}`,
    description: 'The widget\'s colour: Color.DEFAULT, Color.RED, Color.AMBER, Color.GREEN, Color.BLUE or Color.VIOLET.',
    read: (block) => (COLOR_OPTIONS.includes(block.color) ? block.color : 'default'),
    apply: (value) => {
        const color = matchOption(COLOR_OPTIONS, isEnum(value) ? value.name : value);
        return { color: color === 'default' ? undefined : color };
    },
    check: (value) => isEnum(value) && value.type === 'Color',
};

export const canHaveColor = (type) => type !== 'divider' && type !== 'callout';

/* ---------- table cells ---------- */
// A cell is named like a spreadsheet's: column letter, then row number, with row 1 the header
// row. B2 is the first body cell of the second column. Any cell can be read or linked. A linked
// header cell takes text or a number for the heading, or a list that fills the column under it.
// A column whose header is itself an address (a column called "B2") is read as the column:
// headers win.

const TABLE_DEFAULT_ROWS = [['', ''], ['', '']];
export const tableRows = (block) => (Array.isArray(block?.rows) && block.rows.length ? block.rows : TABLE_DEFAULT_ROWS);

const columnLetters = (index) => {
    let out = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    return out;
};

export const cellAddress = (rowIndex, colIndex) => `${columnLetters(colIndex)}${rowIndex + 1}`;

/** "B2" → { row: 1, col: 1, address: "B2" } (0-based), or null when it isn't an address. */
export const parseCellAddress = (name) => {
    const match = /^([A-Za-z]{1,2})([1-9][0-9]{0,2})$/.exec(String(name ?? '').trim());
    if (!match) return null;
    const col = [...match[1].toUpperCase()].reduce((total, ch) => total * 26 + (ch.charCodeAt(0) - 64), 0) - 1;
    return { row: Number(match[2]) - 1, col, address: `${match[1].toUpperCase()}${match[2]}` };
};

// The cell an address names in this table, or null when the table has no such cell.
const cellIn = (block, name) => {
    const cell = parseCellAddress(name);
    const rows = tableRows(block);
    if (!cell || cell.row >= rows.length || cell.col >= (rows[0]?.length || 0)) return null;
    return cell;
};

/** The address if this is a linked-cell field of the table ("b2" → "B2"), else null. */
export const tableCellInput = (block, input) => (block?.type === 'table' ? cellIn(block, input)?.address || null : null);

/** Whether a body cell is filled by its column's linked header (a header link that gives a list). */
export const isColumnFilled = (block, rowIndex, colIndex, results) => {
    const header = cellAddress(0, colIndex);
    return rowIndex > 0 && Boolean(block?.links?.[header]) && !block.links[cellAddress(rowIndex, colIndex)] && Array.isArray(results?.[header]?.value);
};

const escapeHtml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// What a cell holds as a value: always its text, or null when it is empty.
const cellValue = (cell) => {
    const text = stripTags(cell);
    return text === '' ? null : text;
};

export const TABLE_CELL_INPUT = {
    accepts: 'cell',
    description: 'Any body cell, by its address (B2 is column B, row 2; row 1 is the header row): a number or text. While linked, the cell shows the computed value and can\'t be typed in.',
};

export const TABLE_HEADER_INPUT = {
    accepts: 'header',
    itemType: 'cell',
    description: 'A header cell (A1, B1, …): text or a number becomes the heading; a list of numbers or text fills the column under it, item N in body row N (items past the last row are not shown; rows past the last item are left empty). A body cell with its own link keeps it. While linked, the cells it fills can\'t be typed in.',
};

export const TABLE_CELL_OUTPUT = {
    type: 'text',
    description: 'Any cell, by its address (B2 is column B, row 2; row 1 is the header row): its text, numbers too ("3.5", not 3.5). An empty cell has no value. Use the number function to work with it as a number.',
};

const cellText = (value) => escapeHtml(typeof value === 'number' ? String(Math.round(value * 1e6) / 1e6) : value);

const headerInputSpec = (address) => ({
    ...TABLE_HEADER_INPUT,
    read: (block) => {
        const cell = parseCellAddress(address);
        return cellValue(tableRows(block)[0]?.[cell.col] ?? '') ?? '';
    },
    // Writes into the block it is given, so several linked cells can be applied in turn. A list
    // fills the column's body cells, except those with a link of their own.
    apply: (value, block) => {
        const { col } = parseCellAddress(address);
        const rows = tableRows(block).map((row) => [...row]);
        if (col >= (rows[0]?.length || 0)) return { rows };
        if (Array.isArray(value)) {
            for (let r = 1; r < rows.length; r += 1) {
                if (block.links?.[cellAddress(r, col)]) continue;
                rows[r][col] = r - 1 < value.length ? cellText(value[r - 1]) : '';
            }
        } else rows[0][col] = cellText(value);
        return { rows };
    },
    check: (value) => !Array.isArray(value) || value.every((item) => typeof item === 'number' || typeof item === 'string'),
});

const cellInputSpec = (address) => (parseCellAddress(address).row === 0 ? headerInputSpec(address) : {
    ...TABLE_CELL_INPUT,
    read: (block) => {
        const cell = parseCellAddress(address);
        return cellValue(tableRows(block)[cell.row]?.[cell.col] ?? '') ?? '';
    },
    // Writes into the block it is given, so several linked cells can be applied in turn.
    apply: (value, block) => {
        const cell = parseCellAddress(address);
        const rows = tableRows(block).map((row) => [...row]);
        if (rows[cell.row] && cell.col < rows[cell.row].length) {
            rows[cell.row][cell.col] = cellText(value);
        }
        return { rows };
    },
});

/** The fields of a block that can be linked: { name: spec }. A table lists its linked cells. */
export const listInputs = (block) => {
    if (!block) return {};
    const inputs = { ...(LINKABLE_INPUTS[block.type] || {}) };
    if (block.type === 'table') {
        Object.keys(block.links || {})
            .map((input) => tableCellInput(block, input))
            .filter(Boolean)
            .sort((a, b) => {
                const x = parseCellAddress(a);
                const y = parseCellAddress(b);
                return x.row - y.row || x.col - y.col;
            })
            .forEach((address) => {
                inputs[address] = cellInputSpec(address);
            });
    }
    if (canHaveColor(block.type)) inputs.color = COLOR_INPUT;
    return inputs;
};

/** Any field that can be linked, linked or not: a table's every body cell included. */
export const getInputSpec = (block, input) => {
    const listed = listInputs(block)[input];
    if (listed) return listed;
    const address = tableCellInput(block, input);
    return address && address === input ? cellInputSpec(address) : null;
};

/** What a field is called in the editor: its name, or "Cell B2". */
export const linkFieldLabel = (t, input) =>
    parseCellAddress(input) && input !== 'color'
        ? t('admin.notesSection.links.cellField', { address: input })
        : t(`admin.notesSection.links.inputs.${input}`);

const ACCEPTS_TYPE = { number: 'number', list: 'list', option: 'text', text: 'text', boolean: 'boolean', date: 'date', cell: 'cell', header: 'header', color: 'Color' };
const ACCEPTS_ANY = { cell: ['number', 'text'], header: ['number', 'text', 'list'] };
// Widgets name their types text and boolean; FireScript writes them string and bool.
const SCRIPT_TYPE = { text: 'string', boolean: 'bool', number: 'number', date: 'date' };
const scriptName = (type) => SCRIPT_TYPE[type] || type;

// A widget type as FireScript writes it: an array is a tuple, an object a struct, and a built-in
// struct's name (Milestone) is written as it is.
const shapeName = (type, inner = false) => {
    if (typeof type === 'string' && BUILTIN_STRUCTS[type]) return type;
    if (Array.isArray(type)) return inner ? `(${type.map((t) => shapeName(t, true)).join(' * ')})` : type.map((t) => shapeName(t, true)).join(' * ');
    if (type && typeof type === 'object') return `(${Object.entries(type).map(([field, t]) => `${field} : ${shapeName(t)}`).join(', ')})`;
    return scriptName(type);
};

/** The type an output gives, as FireScript writes it: "number", "string list", "(date : date, done : bool, note : string) list". */
export const outputType = (spec) => {
    if (!spec) return null;
    if (!spec.item) return shapeName(spec.type);
    return `${shapeName(spec.item, true)} ${spec.type}`;
};

// The type a field takes, as FireScript writes it: "number", "(date * bool * string) list".
const FIELD_TYPE = { number: 'number', option: 'string', text: 'string', boolean: 'bool', date: 'date', cell: 'Scalar', header: 'Scalar | list', color: 'Color' };
export const fieldType = (spec) => {
    if (!spec) return 'number';
    if (spec.accepts !== 'list') return FIELD_TYPE[spec.accepts] || spec.accepts;
    if (spec.itemType && typeof spec.itemType === 'object') return `${shapeName(spec.itemType, true)} list`;
    if (spec.itemType === 'text') return 'Scalar list';
    return spec.itemType ? `${scriptName(spec.itemType)} list` : 'list';
};
const acceptsValue = (spec, value) => (ACCEPTS_ANY[spec.accepts] || [ACCEPTS_TYPE[spec.accepts]]).includes(typeOf(value));

/* ---------- references ---------- */

export const refForBlock = (block) => `#${block.id}`;

/** Finds the block a reference names: "#<id>", or a title (case and spacing ignored). */
export const findSourceBlock = (blocks, source) => {
    const wanted = String(source || '').trim();
    if (wanted.startsWith('#')) return blocks.find((block) => block.id === wanted.slice(1)) || null;
    const key = wanted.toLowerCase().replace(/\s+/g, ' ');
    const matches = blocks.filter((block) => stripTags(block.label).toLowerCase() === key && key);
    return matches.length === 1 ? matches[0] : null;
};

/** The title a reference shows: the widget's title when it names exactly one widget, else its id. */
export const displayRef = (blocks, block) => {
    const title = stripTags(block?.label);
    if (title && !/[{}]/.test(title) && findSourceBlock(blocks, title) === block) return title;
    return refForBlock(block);
};

// Where each widget reference is, as the language reads the text: { start, end, source }, with
// output (and outputEnd) when a name follows the dot. Inside an f-string's values too, and never
// in plain text. null when the text can't be read yet (while it is being typed).
const refsIn = (text) => {
    let tokens;
    try {
        tokens = tokenize(text);
    } catch (err) {
        return null;
    }
    return tokens.flatMap((token, index) => {
        if (token.type !== 'ref') return [];
        const dot = tokens[index + 1];
        const output = dot?.type === '.' && tokens[index + 2]?.type === 'name' ? tokens[index + 2] : null;
        return [{ start: token.start, end: token.end, source: token.value, output: output?.value, outputEnd: output?.end }];
    });
};

const rewriteRefs = (blocks, expression, toText) => {
    let out = '';
    let at = 0;
    const text = String(expression ?? '');
    const refs = refsIn(text);
    if (refs) {
        refs.forEach(({ start, end, source }) => {
            const block = findSourceBlock(blocks, source);
            if (!block) return;
            out += `${text.slice(at, start)}{${toText(block)}}`;
            at = end;
        });
        return out + text.slice(at);
    }
    const pattern = /\{([^}]*)\}/g;
    let match;
    // Skip braces inside text literals.
    const inString = (index) => (text.slice(0, index).match(/"/g) || []).length % 2 === 1;
    while ((match = pattern.exec(text))) {
        if (inString(match.index)) continue;
        const block = findSourceBlock(blocks, match[1]);
        out += text.slice(at, match.index) + (block ? `{${toText(block)}}` : match[0]);
        at = match.index + match[0].length;
    }
    return out + text.slice(at);
};

// Outputs that were removed once a tuple output covered them, and what each one is now. A saved
// formula that still names one is rewritten to the equivalent (see upgradeExpression), so links
// saved before the change keep working. {} stands for the reference.
const RETIRED_OUTPUTS = {
    todo: {
        done: '{}.progress.done',
        total: '{}.progress.total',
        left: '{}.progress.total - {}.progress.done',
        percent: '{}.progress.percent',
        items: 'map (fun item -> item.text) {}.entries',
        done_items: 'map (fun item -> item.text) (filter (fun item -> item.done) {}.entries)',
        left_items: 'map (fun item -> item.text) (filter (fun item -> !item.done) {}.entries)',
    },
    habit: {
        dates: 'map (fun entry -> entry.date) (filter (fun entry -> entry.done) {}.history)',
        total: 'length (filter (fun entry -> entry.done) {}.history)',
        last: 'last (map (fun entry -> entry.date) (filter (fun entry -> entry.done) {}.history))',
        today: 'any (fun entry -> entry.done && entry.date == today ()) {}.history',
    },
    countdown: { days: '{}.seconds // 86400', hours: '{}.seconds // 3600', minutes: '{}.seconds // 60' },
    world_clock: { hours: 'map (fun clock -> clock.hour) {}.times', minutes: 'map (fun clock -> clock.minute) {}.times' },
    chart: {
        values: 'map (fun point -> point.value) {}.points',
        labels: 'map (fun point -> point.label) {}.points',
        total: 'sum (map (fun point -> point.value) {}.points)',
    },
    timeline: {
        dates: 'map (fun milestone -> milestone.date) {}.milestones',
        total: '{}.progress.total',
        done: '{}.progress.done',
        next: '(sort (map (fun milestone -> milestone.date) (filter (fun milestone -> milestone.status != "Done") {}.milestones)))[0]',
    },
};

// Built-ins that were removed, and the function each call is rewritten to.
const RETIRED_BUILTINS = {
    fst: '(fun (a, _) -> a)',
    snd: '(fun (_, b) -> b)',
    first: '(fun xs -> xs[0])',
    text: 'string',
    fold_left: 'reduce',
    exists: 'any',
    for_all: 'all',
    last: '(fun xs -> xs[-1])',
    pow: '(fun a b -> a ** b)',
};

// FireScript once wrote lists [1; 2], comments (* … *) and a text's character s.[i]. A saved
// formula in that form is rewritten to [1, 2], # … and s[i]. Text, references and # comments are
// copied as they are, so a formula already in the new form comes back unchanged. (*) and (**) are
// the operators now, not empty comments.
const QUOTE_CHARS = '"“”';
const upgradeSyntax = (text) => {
    let out = '';
    let i = 0;
    const copyQuoted = () => {
        let j = i + 1;
        while (j < text.length && !QUOTE_CHARS.includes(text[j])) j += text[j] === '\\' ? 2 : 1;
        out += text.slice(i, j + 1);
        i = j + 1;
    };
    const comment = () => {
        let depth = 0;
        let j = i;
        while (j < text.length) {
            if (text.startsWith('(*', j)) {
                depth += 1;
                j += 2;
            } else if (text.startsWith('*)', j)) {
                depth -= 1;
                j += 2;
                if (!depth) break;
            } else if (QUOTE_CHARS.includes(text[j])) {
                j += 1;
                while (j < text.length && !QUOTE_CHARS.includes(text[j])) j += text[j] === '\\' ? 2 : 1;
                j += 1;
            } else j += 1;
        }
        if (depth) {
            out += text.slice(i);
            i = text.length;
            return;
        }
        out += text
            .slice(i + 2, j - 2)
            .trim()
            .split('\n')
            .map((line) => `# ${line.trim()}`.trimEnd())
            .join('\n');
        i = j;
        while (text[i] === ' ' || text[i] === '\t') i += 1;
        if (i < text.length && text[i] !== '\n') out += '\n';
    };
    const fString = () => {
        out += text.slice(i, i + 2);
        i += 2;
        while (i < text.length) {
            const ch = text[i];
            if (ch === '\\') {
                out += text.slice(i, i + 2);
                i += 2;
            } else if (QUOTE_CHARS.includes(ch)) {
                out += ch;
                i += 1;
                return;
            } else if ((ch === '{' || ch === '}') && text[i + 1] === ch) {
                out += ch + ch;
                i += 2;
            } else if (ch === '{') {
                out += ch;
                i += 1;
                code(true);
                if (i < text.length) {
                    out += '}';
                    i += 1;
                }
            } else {
                out += ch;
                i += 1;
            }
        }
    };
    const code = (inValue) => {
        while (i < text.length) {
            const ch = text[i];
            if (inValue && ch === '}') return;
            if (ch === 'f' && QUOTE_CHARS.includes(text[i + 1]) && !/[A-Za-z0-9_']/.test(text[i - 1] || '')) fString();
            else if (QUOTE_CHARS.includes(ch)) copyQuoted();
            else if (ch === '{' || ch === '#') {
                // A reference is copied whole; a comment up to the end of its line.
                const close = ch === '{' ? text.indexOf('}', i) : text.indexOf('\n', i);
                const end = close === -1 ? text.length : close + (ch === '{' ? 1 : 0);
                out += text.slice(i, end);
                i = end;
            } else if (text.startsWith('(*', i) && !/^\(\*\*?\)/.test(text.slice(i, i + 4))) comment();
            else if (text.startsWith('.[', i)) {
                out += '[';
                i += 2;
            } else {
                out += ch === ';' ? ',' : ch;
                i += 1;
            }
        }
    };
    code(false);
    return out;
};

// The random built-ins once took a seed; that form is now the _seed one. A call with the seed's
// argument count (random with a value other than ()) is rewritten to it, so a saved roll stays put.
const SEEDED_ARGS = { random: 1, random_int: 3, pick: 2, shuffle: 2 };
// Calls of removed built-ins that are rewritten whole, from their values' text:
// append xs a b is (xs + [a, b]), and concat a b is f"{ a }{ b }".
const CALL_REWRITES = {
    append: ([list, ...values]) => (values.length ? `(${list} + [${values.join(', ')}])` : null),
    concat: (values) => `f"${values.map((value) => `{ ${value} }`).join('')}"`,
};
const parseAny = (text) => {
    try {
        return parse(text);
    } catch (err) {
        try {
            return parse(text, { definitions: true });
        } catch (err2) {
            return null;
        }
    }
};
// One pass over the calls: the outermost ones that need rewriting, as edits of the text.
const callEdits = (text, bound) => {
    const tree = parseAny(text);
    if (!tree) return [];
    const found = [];
    const visit = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
            node.forEach(visit);
            return;
        }
        const { callee, args } = node;
        const name = node.type === 'call' && callee?.type === 'name' && !callee.builtin && !bound.has(callee.name) ? callee.name : null;
        if (name && CALL_REWRITES[name]) {
            const replacement = CALL_REWRITES[name](args.map((arg) => text.slice(arg.start, arg.end)));
            if (replacement) {
                // Whatever is inside is rewritten on the next pass.
                found.push({ start: node.start, end: node.end, replacement });
                return;
            }
        }
        if (name && args.length === SEEDED_ARGS[name] && !(name === 'random' && args[0].type === 'unit')) {
            found.push({ start: callee.start, end: callee.end, replacement: `${name}_seed` });
        }
        Object.values(node).forEach(visit);
    };
    visit(tree);
    return found;
};
const applyEdits = (text, edits) => {
    let out = '';
    let at = 0;
    edits
        .sort((a, b) => a.start - b.start)
        .forEach(({ start, end, replacement }) => {
            if (start < at) return;
            out += text.slice(at, start) + replacement;
            at = end;
        });
    return out + text.slice(at);
};
const upgradeCalls = (text, bound) => {
    let current = text;
    for (let pass = 0; pass < 20; pass += 1) {
        const edits = callEdits(current, bound);
        if (!edits.length) break;
        current = applyEdits(current, edits);
    }
    return current;
};

// Rewrites calls of removed built-ins. A name the formula binds itself (let first xs = … or
// fun first -> …) is its own and is left alone, and so is an output written after a dot and a
// struct's field (text = …, text : string).
// A struct's field named where it is built or unpacked: (date = …), (date : date).
const isFieldLabel = (tokens, index) => ['(', ','].includes(tokens[index - 1]?.type) && ['=', ':'].includes(tokens[index + 1]?.type);
// The positions of the tokens of written types, (x : number | string) or let f x : number = …:
// from the colon to the =, comma or bracket that ends the type.
const typePositions = (tokens) => {
    const out = new Set();
    tokens.forEach((token, start) => {
        if (token.type !== ':') return;
        let depth = 0;
        for (let i = start + 1; i < tokens.length; i += 1) {
            const { type } = tokens[i];
            if (depth === 0 && ['=', ',', ')', 'eof'].includes(type)) return;
            if (type === '(') depth += 1;
            if (type === ')') depth -= 1;
            out.add(i);
        }
    });
    return out;
};
// The positions of the name tokens a formula binds: after let or fun, a struct's name, and a match
// case's names (from with or | up to ->). A type line (type Id = number | string) binds none.
const bindingNames = (tokens) => {
    const out = [];
    let binding = null;
    const types = typePositions(tokens);
    tokens.forEach((token, index) => {
        if (types.has(index)) return;
        if (token.type === 'let' || token.type === 'fun' || token.type === 'struct') binding = token.type;
        else if (token.type === 'name' && token.value === 'type' && tokens[index + 1]?.type === 'name' && tokens[index + 2]?.type === '=') binding = 'type';
        else if (binding === 'type') return;
        else if (token.type === 'with' || (token.type === '|' && !binding)) binding = 'case';
        else if (((binding === 'let' || binding === 'struct') && token.type === '=') || ((binding === 'fun' || binding === 'case') && token.type === '->')) binding = null;
        else if (binding && token.type === 'name' && !token.builtin && tokens[index - 1]?.type !== '.' && !isFieldLabel(tokens, index)) out.push(index);
    });
    return out;
};
const upgradeBuiltins = (text) => {
    let tokens;
    try {
        tokens = tokenize(text);
    } catch (err) {
        return text;
    }
    const bound = new Set(bindingNames(tokens).map((index) => tokens[index].value));
    const called = upgradeCalls(text, bound);
    if (called !== text) return upgradeBuiltins(called);
    const edits = [];
    tokens.forEach((token, index) => {
        const replacement = token.type === 'name' && RETIRED_BUILTINS[token.value];
        if (!replacement || bound.has(token.value) || tokens[index - 1]?.type === '.' || ['=', ':'].includes(tokens[index + 1]?.type)) return;
        edits.push({ start: token.start, end: token.end, replacement });
    });
    return applyEdits(text, edits);
};

// A formula may no longer give its own value a built-in's name. A saved one that did (fun day ->
// day.done, let count = …) has that name, wherever it stands for a value, rewritten to the_day or
// the_count. A struct's field of that name (day.date, (date = …)) and a type (: date) keep theirs.
const renameBuiltinNames = (text) => {
    let tokens;
    try {
        tokens = tokenize(text);
    } catch (err) {
        return text;
    }
    const bound = new Set(bindingNames(tokens).map((index) => tokens[index].value).filter(isBuiltinName));
    if (!bound.size) return text;
    const taken = new Set(tokens.filter((token) => token.type === 'name').map((token) => token.value));
    const renamed = new Map();
    bound.forEach((name) => {
        let fresh = `the_${name}`;
        for (let n = 2; taken.has(fresh); n += 1) fresh = `the_${name}_${n}`;
        taken.add(fresh);
        renamed.set(name, fresh);
    });
    const edits = [];
    const types = typePositions(tokens);
    tokens.forEach((token, index) => {
        if (token.type !== 'name' || token.builtin || !renamed.has(token.value)) return;
        if (tokens[index - 1]?.type === '.' || types.has(index) || isFieldLabel(tokens, index)) return;
        edits.push({ start: token.start, end: token.end, replacement: renamed.get(token.value) });
    });
    return applyEdits(text, edits);
};

/**
 * A formula with every removed output and built-in rewritten to what replaced it:
 * {Clock}.hours becomes (map (fun clock -> clock.hour) {Clock}.times), and fst becomes
 * (fun (a, _) -> a). Anything else is left as it is.
 */
// asTyped leaves a built-in's name a formula gives its own value as it is, so an editor checking
// what is being typed shows the error instead of renaming it.
export const upgradeExpression = (blocks, expression, input = null, { asTyped = false } = {}) => {
    const outputs = upgradeOutputs(blocks, upgradeSyntax(String(expression ?? '')));
    const upgraded = upgradeBuiltins(asTyped ? outputs : renameBuiltinNames(outputs));
    return input === 'color' ? upgradeColors(upgraded) : upgraded;
};

// A Colour link once gave a colour's name as a string ("green"); it now gives the enum's constant.
// Each such string in a Colour link becomes the constant, so saved links keep working.
const upgradeColors = (text) => {
    let tokens;
    try {
        tokens = tokenize(text);
    } catch (err) {
        return text;
    }
    let out = '';
    let at = 0;
    tokens.forEach((token) => {
        const name = token.type === 'string' && /^["“”]$/.test(text[token.start]) ? String(token.value).trim().toLowerCase() : null;
        if (!name || !COLOR_OPTIONS.includes(name)) return;
        out += `${text.slice(at, token.start)}Color.${name.toUpperCase()}`;
        at = token.end;
    });
    return out + text.slice(at);
};

const upgradeOutputs = (blocks, expression) => {
    const text = String(expression ?? '');
    const refs = refsIn(text);
    if (refs) {
        let out = '';
        let at = 0;
        refs.forEach(({ start, source, output, outputEnd }) => {
            const block = output && findSourceBlock(blocks, source);
            const replacement = block && RETIRED_OUTPUTS[block.type]?.[output];
            if (!replacement) return;
            out += `${text.slice(at, start)}(${replacement.split('{}').join(`{${source}}`)})`;
            at = outputEnd;
        });
        return out + text.slice(at);
    }
    const inString = (index) => (text.slice(0, index).match(/"/g) || []).length % 2 === 1;
    return text.replace(/\{([^}]*)\}\.([A-Za-z_][A-Za-z0-9_]*)/g, (match, source, output, index) => {
        if (inString(index)) return match;
        const block = findSourceBlock(blocks, source);
        const replacement = block && RETIRED_OUTPUTS[block.type]?.[output];
        return replacement ? `(${replacement.split('{}').join(`{${source}}`)})` : match;
    });
};

/** Stored form: every reference by id, so renaming a widget never breaks a link. */
export const toStoredExpression = (blocks, expression) => rewriteRefs(blocks, expression, refForBlock);

/** Editing form: references by title where the title is unambiguous. */
export const toDisplayExpression = (blocks, expression) => rewriteRefs(blocks, expression, (block) => displayRef(blocks, block));

/* ---------- types of references ---------- */

/**
 * The type a reference gives, for the type checker: { type, item } (item for a list's items), or
 * null when it can't be known (no such widget or output: working it out reports that).
 */
export const outputTypeIn = (blocks) => (source, output) => {
    const block = findSourceBlock(blocks, source);
    if (!block) return null;
    if (block.type === 'table') {
        // A cell address gives one cell's text; any other name is a column, a list of text.
        return cellIn(block, output) && !tableColumns(block).some((col) => col.name.toLowerCase() === String(output).trim().toLowerCase())
            ? { type: TABLE_CELL_OUTPUT.type }
            : { type: TABLE_COLUMN_OUTPUT.type, item: TABLE_COLUMN_OUTPUT.item };
    }
    const spec = outputsOf(block.type)[output];
    return spec ? { type: spec.type, item: spec.item, tuple: spec.tuple } : null;
};

// An output's structs carry the built-in struct's name its spec gives, so they show as
// Milestone (date = …, …) and are of that type.
const namedStructs = (spec, value) => {
    const name = (struct) => (isRecord(struct) ? makeRecord(struct.fields, spec.item || spec.type) : struct);
    if (BUILTIN_STRUCTS[spec.type]) return name(value);
    if (spec.type === 'list' && BUILTIN_STRUCTS[spec.item] && Array.isArray(value)) return value.map(name);
    return value;
};

/* ---------- formulas written for tuple outputs ---------- */
// Outputs that are structs now gave tuples for a short while, with the fields in the same order. A
// formula written then (let (done, total) = {List}.progress in …) doesn't type-check against the
// structs; it is worked out against the tuple shapes instead, so it keeps working.

// An output whose struct has gained fields since (a checklist's progress) names the fields its
// tuple had, in spec.tuple.
const asTupleType = (type, fields) => {
    if (typeof type === 'string' && BUILTIN_STRUCTS[type]) return asTupleType(BUILTIN_STRUCTS[type], fields);
    if (Array.isArray(type)) return type.map((item) => asTupleType(item));
    if (type && typeof type === 'object') return (fields || Object.keys(type)).map((name) => asTupleType(type[name]));
    return type;
};
const asTupleValue = (value, fields) => {
    if (Array.isArray(value)) return value.map((item) => asTupleValue(item));
    if (isRecord(value)) return makeTuple((fields || Object.keys(value.fields)).map((name) => asTupleValue(value.fields[name])));
    return value;
};
const asTupleRef = (spec) => spec && { type: asTupleType(spec.type, spec.tuple), item: asTupleType(spec.item) };
// A type error the tuple shapes might not have: one found before anything was worked out.
const mayBeTupleFormula = (error) => Boolean(error?.static && (error.code === 'typeMismatch' || error.code === 'unknownField'));

const evaluateLinked = (expression, options) => {
    const result = evaluate(expression, options);
    if (!mayBeTupleFormula(result.error)) return result;
    const legacy = evaluate(expression, {
        ...options,
        typeOfRef: (source, output) => {
            return asTupleRef(options.typeOfRef(source, output));
        },
        resolveRef: (source, output, node) => asTupleValue(options.resolveRef(source, output, node), options.typeOfRef(source, output)?.tuple),
    });
    return legacy.error ? result : legacy;
};

/** An expression's FireScript type in a note ("number list"), or { error }. */
export const typeInNote = (sourceBlocks, expression, { definitions = '' } = {}) => {
    const blocks = Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : [];
    const typeOfRef = outputTypeIn(blocks);
    const defs = noteDefinitions(blocks, definitions, typeOfRef);
    const typed = typeOfExpression(expression, { typeOfRef, definitions: defs });
    if (!mayBeTupleFormula(typed.error)) return typed;
    // A formula written for the tuple outputs: its type against those shapes.
    const legacy = typeOfExpression(expression, {
        definitions: defs,
        typeOfRef: (source, output) => {
            return asTupleRef(typeOfRef(source, output));
        },
    });
    return legacy.error ? typed : legacy;
};

/* ---------- resolving a note ---------- */

/**
 * Works out every link in a note.
 * Returns { blocks, results } where `blocks` are the blocks with linked fields replaced by their
 * computed values (errors keep the stored value), and results[blockId][input] is
 * { expression, value } or { expression, error }.
 */
/* ---------- a note's definitions ---------- */
// A note can define constants, functions and named structs once, for every formula in it:
// `let goal = 300`, `struct person = (name : string, age : number)`. They are stored with the note
// (note.definitions), written with widget references in their stored form, like links.

// The definitions read for a note, removed outputs and built-ins rewritten as in a link.
const noteDefinitions = (blocks, text, typeOfRef, asTyped = false) => readDefinitions(upgradeExpression(blocks, text, null, { asTyped }), { typeOfRef });

/**
 * Checks a note's definitions, for the editor: { errors, names }, where each error is
 * { name?, error } with its place in the text and names lists what the formulas can use, each
 * { name, kind: 'let' | 'struct', type }.
 */
export const checkNoteDefinitions = (sourceBlocks, text) => {
    const blocks = Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : [];
    const { errors, names } = noteDefinitions(blocks, text, outputTypeIn(blocks), true);
    return { errors, names };
};

// asTyped: the field (block id:input) an editor is checking, whose formula is read as typed.
const createNoteResolver = (blocks, now, definitionsText = '', asTyped = null) => {
    const results = {};
    const typeOfRef = outputTypeIn(blocks);
    const definitions = noteDefinitions(blocks, definitionsText, typeOfRef);
    const state = new Map(); // "<id>:<input>" → 'visiting' | result

    const inputResult = (block, input) => {
        const key = `${block.id}:${input}`;
        const known = state.get(key);
        if (known === 'visiting') return { error: makeError('circular', null) };
        if (known) return known;
        const expression = block.links?.[input] ? upgradeExpression(blocks, block.links[input], input, { asTyped: key === asTyped }) : block.links?.[input];
        const spec = getInputSpec(block, input);
        if (!expression || !spec) return null;

        state.set(key, 'visiting');
        const { value, error } = evaluateLinked(expression, {
            // Random draws are the field's own, so two fields with one formula differ.
            randomKey: `${block.id}:${input}`,
            resolveRef: (source, output, node) => outputValue(source, output, node),
            typeOfRef,
            definitions,
            now,
            expects: fieldType(spec),
        });
        let result;
        if (error) result = { expression, error };
        else if (!acceptsValue(spec, value)) {
            result = { expression, error: makeError('typeMismatch', { start: 0, end: expression.length }, { expected: fieldType(spec), found: valueType(value) }) };
        } else if (spec.check && !spec.check(value)) {
            result = { expression, error: spec.accepts === 'list' || spec.accepts === 'header'
                ? makeError('typeMismatch', { start: 0, end: expression.length }, { expected: fieldType(spec), found: valueType(value) })
                : makeError('invalidValue', { start: 0, end: expression.length }, { value }) };
        } else result = { expression, value };
        state.set(key, result);
        results[block.id] = { ...(results[block.id] || {}), [input]: result };
        return result;
    };

    // A table's linked cells, worked out and written into its rows. Only the cells asked for
    // (one column, or one cell), so a cell may read other columns of its own table.
    const withLinkedCells = (block, wanted, node) => {
        let effective = block;
        const cells = Object.keys(block.links || {}).filter((input) => tableCellInput(block, input) === input && wanted(parseCellAddress(input)));
        for (const address of cells) {
            const linked = inputResult(block, address);
            if (linked?.error) return { error: linked.error.code === 'circular' ? makeError('circular', node) : { ...linked.error, start: node.start, end: node.end } };
            if (linked) effective = { ...effective, ...getInputSpec(block, address).apply(linked.value, effective) };
        }
        return { block: effective };
    };

    // The column a name gives: an unlinked header first, then the headings linked headers give
    // (a header whose link gives a list keeps its typed heading). A loop through a linked header
    // whose typed heading is the name asked for is reported as one.
    const findColumn = (block, name) => {
        const wanted = String(name).trim().toLowerCase();
        const headerLinked = (index) => Boolean(block.links?.[cellAddress(0, index)]);
        const plain = tableColumns(block).find((col) => !headerLinked(col.index) && col.name.toLowerCase() === wanted);
        if (plain) return plain;
        const columnCount = tableRows(block)[0]?.length || 0;
        let loop = false;
        for (let index = 0; index < columnCount; index += 1) {
            if (!headerLinked(index)) continue;
            const linked = inputResult(block, cellAddress(0, index));
            if (linked?.error?.code === 'circular' && tableColumns(block).some((col) => col.index === index && col.name.toLowerCase() === wanted)) loop = true;
            if (!linked || linked.error) continue;
            const effective = { ...block, ...getInputSpec(block, cellAddress(0, index)).apply(linked.value, block) };
            const column = tableColumns(effective).find((col) => col.index === index);
            if (column && column.name.toLowerCase() === wanted) return column;
        }
        return loop ? 'circular' : null;
    };

    const tableOutput = (block, output, node) => {
        const column = findColumn(block, output);
        if (column === 'circular') return makeError('circular', node);
        if (column) {
            const { error, block: effective } = withLinkedCells(block, (cell) => cell.col === column.index, node);
            if (error) return error;
            return tableColumns(effective).find((col) => col.index === column.index)?.values || [];
        }
        const cell = cellIn(block, output);
        if (!cell) return makeError('unknownOutput', node, { output });
        // A body cell may be filled by its column's linked header.
        const { error, block: effective } = withLinkedCells(block, (other) => other.address === cell.address || (cell.row > 0 && other.row === 0 && other.col === cell.col), node);
        if (error) return error;
        const value = cellValue(tableRows(effective)[cell.row]?.[cell.col] ?? '');
        return value === null ? makeError('noValue', node) : value;
    };

    const outputValue = (source, output, node) => {
        const block = findSourceBlock(blocks, source);
        if (!block) return makeError('sourceMissing', node, { source });
        if (block.type === 'table') return tableOutput(block, output, node);
        const spec = outputsOf(block.type)[output];
        if (!spec) return makeError('unknownOutput', node, { output });
        let effective = block;
        if (spec.input && block.links?.[spec.input]) {
            const linked = inputResult(block, spec.input);
            if (linked?.error) {
                // A loop through this widget, or a broken link upstream: report it here too.
                return linked.error.code === 'circular' ? makeError('circular', node) : { ...linked.error, start: node.start, end: node.end };
            }
            if (linked) effective = { ...block, ...getInputSpec(block, spec.input).apply(linked.value, block) };
        }
        const value = spec.get(effective, { now });
        return value === null || value === undefined ? makeError('noValue', node) : namedStructs(spec, value);
    };

    return { results, inputResult, outputValue, typeOfRef, definitions };
};

/** Works out any expression against a note, as a link would: { value } or { error }. */
export const evaluateInNote = (sourceBlocks, expression, { now = Date.now(), definitions = '' } = {}) => {
    const blocks = Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : [];
    const { outputValue, typeOfRef, definitions: defs } = createNoteResolver(blocks, now, definitions);
    return evaluateLinked(upgradeExpression(blocks, expression), { resolveRef: outputValue, typeOfRef, definitions: defs, now });
};

export const resolveNoteLinks = (sourceBlocks, { now = Date.now(), definitions = '', asTyped = null } = {}) => {
    const blocks = Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : [];
    const hasLinks = blocks.some((block) => block.links && Object.keys(block.links).length);
    if (!hasLinks) return { blocks, results: {} };

    const { results, inputResult } = createNoteResolver(blocks, now, definitions, asTyped);
    blocks.forEach((block) => {
        Object.keys(block.links || {}).forEach((input) => inputResult(block, input));
    });

    // Every widget in a loop shows "Circular link", not only the one where it was noticed.
    Object.values(results).forEach((byInput) =>
        Object.entries(byInput).forEach(([input, result]) => {
            if (result.error?.code === 'circular') byInput[input] = { ...result, error: { ...result.error, start: 0, end: result.expression.length } };
        })
    );

    const resolved = blocks.map((block) => {
        const byInput = results[block.id];
        if (!byInput) return block;
        let next = block;
        Object.entries(byInput).forEach(([input, result]) => {
            if (!result.error) next = { ...next, ...getInputSpec(block, input).apply(result.value, next) };
        });
        return next;
    });
    return { blocks: resolved, results };
};

export { isError };
