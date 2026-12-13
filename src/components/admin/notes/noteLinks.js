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
import { dateText, evaluate, isError, makeError, makeTuple, parseDateText, typeOf, typeOfExpression, valueType } from './fireScript.js';
import { CHART_MAX_POINTS, chartPoints, chartTarget } from './noteChart.js';
import { habitDays, habitDaysChanges, habitDoneKeys } from './noteHabits.js';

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
                const parts = new Intl.DateTimeFormat('en-US', { timeZone: clock?.zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
                const get = (type) => Number(parts.find((part) => part.type === type)?.value);
                return clock?.zone ? { hour: get('hour') % 24, minute: get('minute') } : null;
            } catch (error) {
                return null;
            }
        })
        .filter(Boolean);

const trimmedText = (value) => String(value ?? '').trim() || null;

// A label as a chart stores it: text, with commas (which separate labels) turned to spaces.
const chartLabelText = (item) => (typeof item === 'number' ? chartNumber(item) : String(item)).replace(/,/g, ' ').trim();

// The day of a stored date ("2026-12-25", or a countdown's "2026-12-25T09:00"), or null when unset
// or unreadable. Expressions see only the day.
const storedDate = (text) => parseDateText(String(text ?? '').trim().slice(0, 10)) || null;

const habitDates = (block) => habitDoneKeys(habitDays(block)).map(storedDate).filter(Boolean);

// Every kept day of a habit as a (date, ticked, note) triple, earliest first.
const habitHistory = (block) => {
    const days = habitDays(block);
    return Object.keys(days)
        .sort()
        .map((key) => [storedDate(key), days[key]])
        .filter(([date]) => date)
        .map(([date, day]) => makeTuple([date, Boolean(day.done), String(day.note ?? '').trim()]));
};

// A list of (date, bool, string) triples, as a habit's history takes it.
const isHabitHistory = (value) =>
    value.every((item) => item?.kind === 'tuple' && item.items.length === 3 && typeOf(item.items[0]) === 'date' && typeof item.items[1] === 'boolean' && typeof item.items[2] === 'string');

const timelineEvents = (block) => (Array.isArray(block.timelineEvents) ? block.timelineEvents : []).filter((ev) => ev && (String(ev.title || '').trim() || ev.date || String(ev.desc || '').trim()));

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
        .map(([front, back]) => makeTuple([front, back]));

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
    },
    callout: {
        text: { type: 'text', description: 'The callout\'s text, without its formatting (line breaks are kept). No value when it is empty.', input: 'text', get: (block) => richPlainText(block.text) },
    },
    code: {
        text: { type: 'text', description: 'The code, as typed. No value when it is empty.', input: 'text', get: (block) => (String(block.text ?? '').trim() ? String(block.text) : null) },
    },
    list: {
        items: { type: 'list', item: 'text', description: 'The items, as a list of text from top to bottom (empty lines are skipped).', input: 'items', get: (block) => listItems(block) },
    },
    todo: {
        done: { type: 'number', description: 'Items ticked off.', input: 'items', get: (block) => todoItems(block).filter((item) => item.checked).length },
        total: { type: 'number', description: 'Items in the list (empty lines are not counted).', input: 'items', get: (block) => todoItems(block).length },
        left: { type: 'number', description: 'Items not ticked off yet.', input: 'items', get: (block) => todoItems(block).filter((item) => !item.checked).length },
        percent: {
            type: 'number',
            description: 'Share of items ticked off, 0–100 (0 when the list is empty).',
            input: 'items',
            get: (block) => {
                const items = todoItems(block);
                return items.length ? (items.filter((item) => item.checked).length / items.length) * 100 : 0;
            },
        },
        items: { type: 'list', item: 'text', description: 'Every item\'s text, as a list from top to bottom (empty lines are skipped).', input: 'items', get: (block) => todoTexts(block) },
        done_items: { type: 'list', item: 'text', description: 'The text of the items ticked off, from top to bottom.', input: 'items', get: (block) => todoTexts(block, (item) => item.checked) },
        left_items: { type: 'list', item: 'text', description: 'The text of the items not ticked off yet, from top to bottom.', input: 'items', get: (block) => todoTexts(block, (item) => !item.checked) },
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
        total: {
            type: 'number',
            description: 'Days ticked in every month.',
            input: 'history',
            get: (block) => habitDoneKeys(habitDays(block)).length,
        },
        dates: { type: 'list', item: 'date', description: 'Every day ticked, as a list of dates, earliest first.', input: 'history', get: (block) => habitDates(block) },
        last: {
            type: 'date',
            description: 'The last day ticked. No value until a day is ticked.',
            input: 'history',
            get: (block) => {
                const dates = habitDates(block);
                return dates.length ? dates[dates.length - 1] : null;
            },
        },
        history: {
            type: 'list',
            item: ['date', 'boolean', 'text'],
            description: 'Every day that is ticked or has a note, as a (date, ticked, note) triple, earliest first; a day without a note has "".',
            input: 'history',
            get: (block) => habitHistory(block),
        },
    },
    countdown: {
        date: { type: 'date', description: 'The day counted down to. No value until a date is set.', input: 'date', get: (block) => storedDate(block.dateTime) },
        days: {
            type: 'number',
            description: 'Whole days left until the date; negative once it has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => countdownLeft(block, now, DAY_MS),
        },
        hours: {
            type: 'number',
            description: 'Whole hours left until the date and time; negative once it has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => countdownLeft(block, now, HOUR_MS),
        },
        minutes: {
            type: 'number',
            description: 'Whole minutes left until the date and time; negative once it has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => countdownLeft(block, now, MINUTE_MS),
        },
        seconds: {
            type: 'number',
            description: 'Whole seconds left until the date and time; negative once it has passed. No value until a date is set.',
            input: 'date',
            get: (block, { now }) => countdownLeft(block, now, SECOND_MS),
        },
    },
    world_clock: {
        hours: { type: 'list', item: 'number', description: 'The hour now (0–23) on each clock, in the order shown.', get: (block, { now }) => clockTimes(block, now).map((time) => time.hour) },
        minutes: { type: 'list', item: 'number', description: 'The minute now (0–59) on each clock, in the order shown.', get: (block, { now }) => clockTimes(block, now).map((time) => time.minute) },
    },
    voice: {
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
        values: { type: 'list', item: 'number', description: `The values drawn, as a list of numbers (at most ${CHART_MAX_POINTS}).`, input: 'values', get: (block) => chartValues(block) },
        labels: { type: 'list', item: 'text', description: 'The label of each value drawn, as a list of text (an unlabelled value gives "").', input: 'labels', get: (block) => chartLabels(block) },
        total: { type: 'number', description: 'The sum of the values drawn.', input: 'values', get: (block) => chartValues(block).reduce((sum, n) => sum + n, 0) },
        target: { type: 'number', description: 'The target line\'s value. No value until a target is set.', input: 'target', get: (block) => chartTarget(block) },
    },
    picker: {
        choice: { type: 'text', description: 'The option last picked. No value until one is picked.', get: (block) => String(block.pickerChoice ?? '').trim() || null },
        options: { type: 'list', item: 'text', description: 'The options, as a list of text.', input: 'options', get: (block) => pickerOptions(block) },
    },
    flashcards: {
        cards: { type: 'number', description: 'Cards in the deck.', get: (block) => (Array.isArray(block.cards) ? block.cards.length : 0) },
        pairs: {
            type: 'list',
            item: ['text', 'text'],
            description: 'Each card as a (front, back) pair, as a list of pairs (blank cards are skipped).',
            get: (block) => flashcardPairs(block),
        },
    },
    date: {
        date: { type: 'date', description: 'The date shown. No value until a date is set.', input: 'date', get: (block) => storedDate(block.date) },
    },
    timeline: {
        total: { type: 'number', description: 'Milestones in the timeline.', get: (block) => timelineEvents(block).length },
        done: { type: 'number', description: 'Milestones marked done.', get: (block) => timelineEvents(block).filter((ev) => ev.status === 'completed').length },
        dates: { type: 'list', item: 'date', description: 'The milestones\' dates, in the order shown (milestones without a date are skipped).', get: (block) => timelineEvents(block).map((ev) => storedDate(ev.date)).filter(Boolean) },
        next: {
            type: 'date',
            description: 'The earliest date of a milestone not done yet. No value when every dated milestone is done.',
            get: (block) => {
                const open = timelineEvents(block)
                    .filter((ev) => ev.status !== 'completed')
                    .map((ev) => storedDate(ev.date))
                    .filter(Boolean)
                    .sort((a, b) => a.ms - b.ms);
                return open[0] || null;
            },
        },
    },
};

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
    return Object.entries(WIDGET_OUTPUTS[block.type] || {}).map(([name, spec]) => ({ name, type: outputType(spec) }));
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
    },
    callout: {
        text: {
            accepts: 'text',
            description: 'The callout\'s text: any text, shown without formatting. Line breaks are kept. While linked, it can\'t be typed in.',
            read: (block) => richPlainText(block.text) ?? '',
            apply: (value) => ({ text: richHtml(value) }),
        },
    },
    code: {
        text: {
            accepts: 'text',
            description: 'The code: any text, shown as written. While linked, it can\'t be typed in.',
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
            itemType: ['date', 'boolean', 'text'],
            description: 'The whole habit: a list of (date, ticked, note) triples, one per day, such as [(date "2026-12-11", true, "5 km")]. Days not in the list are not ticked and have no note; a later triple for the same day wins. While linked, days can\'t be ticked or noted by hand.',
            read: (block) => habitHistory(block),
            apply: (value, block) => {
                const days = {};
                value.forEach(({ items: [date, done, note] }) => {
                    days[dateText(date)] = { done, note };
                });
                return { ...habitDaysChanges(days), habitMonth: block.habitMonth };
            },
            check: isHabitHistory,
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
    status: {
        state: {
            accepts: 'option',
            options: STATUS_OPTIONS,
            description: 'One of "Not started", "In progress", "Blocked", "Done" (case does not matter).',
            read: (block) => block.status || 'In progress',
            apply: (value) => ({ status: matchOption(STATUS_OPTIONS, value) }),
            check: (value) => Boolean(matchOption(STATUS_OPTIONS, value)),
        },
    },
};

// Every widget that has a colour can take it from a link.
export const COLOR_INPUT = {
    accepts: 'option',
    options: COLOR_OPTIONS,
    description: 'The widget\'s colour: "default", "red", "amber", "green", "blue" or "violet".',
    read: (block) => (COLOR_OPTIONS.includes(block.color) ? block.color : 'default'),
    apply: (value) => {
        const color = matchOption(COLOR_OPTIONS, value);
        return { color: color === 'default' ? undefined : color };
    },
    check: (value) => Boolean(matchOption(COLOR_OPTIONS, value)),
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

const ACCEPTS_TYPE = { number: 'number', list: 'list', option: 'text', text: 'text', date: 'date', cell: 'cell', header: 'header' };
const ACCEPTS_ANY = { cell: ['number', 'text'], header: ['number', 'text', 'list'] };
// Widgets name their types text and boolean; FireScript writes them string and bool.
const SCRIPT_TYPE = { text: 'string', boolean: 'bool', number: 'number', date: 'date' };
const scriptName = (type) => SCRIPT_TYPE[type] || type;

/** The type an output gives, as FireScript writes it: "number", "string list", "(date * bool * string) list". */
export const outputType = (spec) => {
    if (!spec) return null;
    if (!spec.item) return scriptName(spec.type);
    const item = Array.isArray(spec.item) ? `(${spec.item.map(scriptName).join(' * ')})` : scriptName(spec.item);
    return `${item} ${spec.type}`;
};

// The type a field takes, as FireScript writes it: "number", "(date * bool * string) list".
const FIELD_TYPE = { number: 'number', option: 'string', text: 'string', date: 'date', cell: 'number | string', header: 'number | string | list' };
export const fieldType = (spec) => {
    if (!spec) return 'number';
    if (spec.accepts !== 'list') return FIELD_TYPE[spec.accepts] || spec.accepts;
    if (Array.isArray(spec.itemType)) return `(${spec.itemType.map(scriptName).join(' * ')}) list`;
    if (spec.itemType === 'text') return '(number | string) list';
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

const rewriteRefs = (blocks, expression, toText) => {
    let out = '';
    let at = 0;
    const text = String(expression ?? '');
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
    const spec = WIDGET_OUTPUTS[block.type]?.[output];
    return spec ? { type: spec.type, item: spec.item } : null;
};

/** An expression's FireScript type in a note ("number list"), or { error }. */
export const typeInNote = (sourceBlocks, expression) =>
    typeOfExpression(expression, { typeOfRef: outputTypeIn(Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : []) });

/* ---------- resolving a note ---------- */

/**
 * Works out every link in a note.
 * Returns { blocks, results } where `blocks` are the blocks with linked fields replaced by their
 * computed values (errors keep the stored value), and results[blockId][input] is
 * { expression, value } or { expression, error }.
 */
const createNoteResolver = (blocks, now) => {
    const results = {};
    const typeOfRef = outputTypeIn(blocks);
    const state = new Map(); // "<id>:<input>" → 'visiting' | result

    const inputResult = (block, input) => {
        const key = `${block.id}:${input}`;
        const known = state.get(key);
        if (known === 'visiting') return { error: makeError('circular', null) };
        if (known) return known;
        const expression = block.links?.[input];
        const spec = getInputSpec(block, input);
        if (!expression || !spec) return null;

        state.set(key, 'visiting');
        const { value, error } = evaluate(expression, {
            resolveRef: (source, output, node) => outputValue(source, output, node),
            typeOfRef,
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
        const spec = WIDGET_OUTPUTS[block.type]?.[output];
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
        return value === null || value === undefined ? makeError('noValue', node) : value;
    };

    return { results, inputResult, outputValue, typeOfRef };
};

/** Works out any expression against a note, as a link would: { value } or { error }. */
export const evaluateInNote = (sourceBlocks, expression, { now = Date.now() } = {}) => {
    const blocks = Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : [];
    const { outputValue, typeOfRef } = createNoteResolver(blocks, now);
    return evaluate(expression, { resolveRef: outputValue, typeOfRef, now });
};

export const resolveNoteLinks = (sourceBlocks, { now = Date.now() } = {}) => {
    const blocks = Array.isArray(sourceBlocks) ? sourceBlocks.filter(Boolean) : [];
    const hasLinks = blocks.some((block) => block.links && Object.keys(block.links).length);
    if (!hasLinks) return { blocks, results: {} };

    const { results, inputResult } = createNoteResolver(blocks, now);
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
