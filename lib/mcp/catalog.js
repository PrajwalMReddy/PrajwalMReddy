/**
 * Everything the MCP servers offer: tools, resources and prompts.
 * Shared by the remote server (lib/api-handlers/mcp.js, at /api/mcp) and the local stdio
 * server (mcp/server.mjs), so both always match.
 *
 * Every tool works through the site's own API (lib/internalApi.js), so data written here is
 * checked and stored exactly as if it had been entered on the website.
 */

const { createInternalApi, ApiError } = require('../internalApi');
const { WIDGETS_SCHEMA, CHANGES_SCHEMA, addWidgets, changeWidget, removeWidget, describeWidgets } = require('../noteWidgets');
const { OTHER: NO_CATEGORY, summarize: summarizeScreenTime } = require('../screenTime');

const CMS_TYPES = ['home', 'about', 'projects', 'experiences', 'blog', 'quotes', 'research', 'photography', 'konami', 'now', 'updates'];
const INCOME_TYPES = ['income', 'repayment', 'injection'];
const INTERACTION_TYPES = ['meeting', 'call', 'email', 'coffee', 'message', 'event', 'other'];
const REMINDER_REPEATS = ['none', 'yearly', 'monthly', 'weekly'];
const DATE = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };

const today = () => new Date().toISOString().slice(0, 10);
const round2 = (n) => Math.round(n * 100) / 100;
const lower = (v) => String(v || '').toLowerCase();
const dateKey = (v) => (v ? String(v instanceof Date ? v.toISOString() : v).slice(0, 10) : null);
const limitOf = (v, fallback, max = 200) => Math.max(1, Math.min(max, Number(v) || fallback));
const snippet = (text, length = 280) => {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > length ? `${clean.slice(0, length)}…` : clean;
};
// Only the fields a caller actually passed
const pick = (args, keys) => Object.fromEntries(keys.filter((k) => args[k] !== undefined).map((k) => [k, args[k]]));
const screenTimeCategories = async (api) => (await api.get(`/api/screen-time?from=${today()}&to=${today()}`)).settings.categories;
const requireId = (id, what) => {
    if (!/^[a-f0-9]{24}$/i.test(String(id || ''))) throw new Error(`A valid ${what} id is required`);
    return String(id);
};

// ---------------------------------------------------------------------------
// Shapes returned to the model
// ---------------------------------------------------------------------------

const noteSummary = (n) => ({
    id: n.id,
    title: n.title,
    folder: n.folder,
    pinned: n.pinned,
    archived: n.archived,
    updatedAt: n.updatedAt,
    snippet: snippet(n.content),
});

const noteFull = (n) => ({
    id: n.id,
    title: n.title,
    folder: n.folder,
    pinned: n.pinned,
    archived: n.archived,
    linkedNote: n.linkedNote || null,
    definitions: n.definitions || undefined,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
    content: n.content,
});

const libraryShape = (i) => ({
    id: i.id,
    name: i.name,
    type: i.type,
    read: i.read,
    tags: i.tags,
    folder: i.folder || undefined,
    url: i.url || undefined,
    site: i.site || undefined,
    description: i.description || undefined,
    size: i.size,
    hasAudio: i.hasAudio || undefined,
    savedAt: i.createdAt,
    libraryPage: `https://admin.prajwalmreddy.com/library/${i.id}`,
});

const todoShape = (t) => ({
    id: t.id,
    title: t.title,
    completed: t.completed,
    priority: t.priority,
    dueDate: t.dueDate,
    scheduledAt: t.scheduledAt,
    tags: t.tags,
    description: t.description || undefined,
    link: t.link || undefined,
    estimatedTime: t.estimatedTime || undefined,
    recurrence: t.recurrence !== 'none' ? t.recurrence : undefined,
    subtasks: t.subtasks && t.subtasks.length ? t.subtasks : undefined,
    personName: t.personName || undefined,
    completedAt: t.completedAt || undefined,
});

const contactSummary = (p) => ({
    id: p.id,
    name: p.name,
    role: p.role || undefined,
    company: p.company || undefined,
    category: p.category || undefined,
    tags: p.tags,
    nextFollowUpAt: p.nextFollowUpAt,
    followUpStatus: p.followUpStatus,
    lastInteractionAt: p.lastInteractionAt ? p.lastInteractionAt.slice(0, 10) : null,
});

const interactionShape = (i) => ({
    id: i.id,
    date: i.date,
    type: i.type,
    summary: i.summary,
    notes: i.notes || undefined,
    followUpNotes: i.followUpNotes || undefined,
});

// ---------------------------------------------------------------------------
// Shared lookups
// ---------------------------------------------------------------------------

async function findNote(api, { id, title }) {
    const notes = await api.get('/api/notes');
    if (id) {
        const note = notes.find((n) => n.id === id);
        if (!note) throw new Error(`No note with id ${id}`);
        return note;
    }
    if (title) {
        const wanted = lower(title).trim();
        const note = notes.find((n) => lower(n.title) === wanted) || notes.find((n) => lower(n.title).includes(wanted));
        if (!note) throw new Error(`No note titled "${title}"`);
        return note;
    }
    throw new Error('Give either id or title');
}

async function findContact(api, { id, name }) {
    if (id) return api.get(`/api/networking/people/${requireId(id, 'contact')}`);
    if (!name) throw new Error('Give either id or name');
    const { people } = await api.get(`/api/networking/people?search=${encodeURIComponent(name)}&sort=name`);
    const wanted = lower(name).trim();
    const person = people.find((p) => lower(p.name) === wanted) || people.find((p) => lower(p.name).includes(wanted)) || people[0];
    if (!person) throw new Error(`No contact matching "${name}"`);
    return api.get(`/api/networking/people/${person.id}`);
}

function inPeriod(date, { year, month, from, to }) {
    const key = dateKey(date);
    if (!key) return !(year || month || from || to);
    if (year && Number(key.slice(0, 4)) !== Number(year)) return false;
    if (month && Number(key.slice(5, 7)) !== Number(month)) return false;
    if (from && key < from) return false;
    if (to && key > to) return false;
    return true;
}

async function budgetSummary(api, period = {}) {
    const [expenses, income] = await Promise.all([api.get('/api/budget/expenses'), api.get('/api/budget/income')]);
    const ex = expenses.filter((e) => inPeriod(e.date, period));
    const inc = income.filter((i) => inPeriod(i.date, period));

    const byCategory = {};
    ex.forEach((e) => {
        const cat = e.category || 'Uncategorized';
        byCategory[cat] = (byCategory[cat] || 0) + (Number(e.cost) || 0);
    });
    const incomeByType = Object.fromEntries(INCOME_TYPES.map((t) => [t, 0]));
    inc.forEach((i) => {
        incomeByType[i.type] = (incomeByType[i.type] || 0) + (Number(i.value) || 0);
    });

    const totalExpenses = ex.reduce((s, e) => s + (Number(e.cost) || 0), 0);
    const totalIncome = inc.reduce((s, i) => s + (Number(i.value) || 0), 0);
    const label = period.year ? (period.month ? `${period.year}-${String(period.month).padStart(2, '0')}` : String(period.year)) : 'all time';

    return {
        period: label,
        totalIncome: round2(totalIncome),
        incomeByType: Object.fromEntries(Object.entries(incomeByType).map(([k, v]) => [k, round2(v)])),
        totalExpenses: round2(totalExpenses),
        net: round2(totalIncome - totalExpenses),
        expenseCount: ex.length,
        incomeCount: inc.length,
        expensesByCategory: Object.fromEntries(
            Object.entries(byCategory).sort(([, a], [, b]) => b - a).map(([k, v]) => [k, round2(v)])
        ),
    };
}

async function activeTodos(api) {
    const todos = await api.get('/api/todos');
    return todos.filter((t) => !t.completed && !t.isRecurringMaster);
}

async function followUps(api) {
    const { people } = await api.get('/api/networking/people?sort=nextFollowUp');
    const now = today();
    return people
        .filter((p) => p.nextFollowUpAt && p.followUpStatus !== 'completed')
        .map((p) => ({ ...contactSummary(p), overdue: p.nextFollowUpAt < now, followUpNotes: p.followUpNotes || undefined }));
}

// Reminders: the next date each one falls on, matching the dashboard
// (src/components/admin/dashboard/reminderUtils.js), worked out in UTC.
const DAY_MS = 24 * 60 * 60 * 1000;
const utcDate = (y, m, d) => new Date(Date.UTC(y, m, d));
const clampedUtc = (y, m, d) => utcDate(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()));

function nextOccurrence(reminder, todayKey = today()) {
    const match = String(reminder.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const anchor = utcDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const [ty, tm, td] = todayKey.split('-').map(Number);
    const start = utcDate(ty, tm - 1, td);

    if (!reminder.repeat || reminder.repeat === 'none') return anchor >= start ? anchor : null;
    if (anchor >= start && reminder.repeat !== 'yearly') return anchor;

    let next;
    if (reminder.repeat === 'weekly') {
        next = new Date(start.getTime() + ((anchor.getUTCDay() - start.getUTCDay() + 7) % 7) * DAY_MS);
    } else if (reminder.repeat === 'monthly') {
        next = clampedUtc(start.getUTCFullYear(), start.getUTCMonth(), anchor.getUTCDate());
        if (next < start) next = clampedUtc(start.getUTCFullYear(), start.getUTCMonth() + 1, anchor.getUTCDate());
    } else {
        next = clampedUtc(start.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate());
        if (next < start) next = clampedUtc(start.getUTCFullYear() + 1, anchor.getUTCMonth(), anchor.getUTCDate());
        if (anchor > next) next = anchor;
    }
    return next;
}

function reminderShape(r, todayKey = today()) {
    const next = nextOccurrence(r, todayKey);
    const nextDate = next ? next.toISOString().slice(0, 10) : null;
    const [ty, tm, td] = todayKey.split('-').map(Number);
    return {
        id: r.id,
        title: r.title,
        repeat: r.repeat,
        date: r.date,
        leadDays: r.leadDays,
        note: r.note || undefined,
        nextDate,
        daysUntil: next ? Math.round((next - utcDate(ty, tm - 1, td)) / DAY_MS) : null,
    };
}

async function upcomingReminders(api, withinDays) {
    const reminders = (await api.get('/api/reminders')).map((r) => reminderShape(r));
    return reminders
        .filter((r) => r.nextDate && r.daysUntil <= (withinDays === undefined ? (Number(r.leadDays) || 0) : withinDays))
        .sort((a, b) => a.daysUntil - b.daysUntil);
}

// The fields that link a task to a contact; fails if the contact does not exist
async function contactLink(api, id) {
    const { person } = await api.get(`/api/networking/people/${requireId(id, 'contact')}`);
    return { personId: person.id, personName: person.name };
}

// Sub-tasks are matched by id, or by title (case ignored)
function findSubtask(subtasks, ref) {
    const wanted = lower(ref).trim();
    return subtasks.find((st) => String(st.id) === String(ref)) || subtasks.find((st) => lower(st.title).trim() === wanted);
}

const expenseShape = (e) => ({ id: e.id, serialNumber: e.serialNumber, date: dateKey(e.date), item: e.item, category: e.category, cost: e.cost });
const incomeShape = (i) => ({ id: i.id, no: i.no, date: dateKey(i.date), item: i.item, value: i.value, type: i.type });

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

const TOOLS = [
    // ----- Notes -----
    {
        name: 'search_notes',
        description: 'Search notes by words in the title or body, folder, or pinned state. Returns short snippets; use get_note for the full text.',
        inputSchema: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'Words to look for in the title or body' },
                folder: { type: 'string', description: 'Only notes in this folder (subfolders included)' },
                pinnedOnly: { type: 'boolean', description: 'Only pinned notes' },
                includeArchived: { type: 'boolean', description: 'Include archived notes (default false)' },
                limit: { type: 'number', description: 'Most notes to return (default 15)' },
            },
        },
        async run(args, api) {
            const notes = await api.get('/api/notes');
            const q = lower(args.query).trim();
            const folder = String(args.folder || '').replace(/^\/+|\/+$/g, '');
            const matches = notes.filter((n) => {
                if (!args.includeArchived && n.archived) return false;
                if (args.pinnedOnly && !n.pinned) return false;
                if (folder && n.folder !== folder && !n.folder.startsWith(`${folder}/`)) return false;
                return !q || lower(n.title).includes(q) || lower(n.content).includes(q);
            });
            matches.sort((a, b) => Number(b.pinned) - Number(a.pinned));
            return { total: matches.length, notes: matches.slice(0, limitOf(args.limit, 15)).map(noteSummary) };
        },
    },
    {
        name: 'get_note',
        description: 'Get the full text of one note by id, or by title, with its widgets and their ids.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                title: { type: 'string', description: 'Note title (exact match preferred, otherwise the first title containing it)' },
            },
        },
        async run(args, api) {
            const note = await findNote(api, args);
            return { ...noteFull(note), widgets: describeWidgets(note) };
        },
    },
    {
        name: 'create_note',
        description: 'Create a note. The body is Markdown; widgets (checklists, tables, charts, countdowns, maps and more) can follow it.',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'Note title' },
                content: { type: 'string', description: 'Body in Markdown' },
                folder: { type: 'string', description: 'Folder path, e.g. "Work/Ideas" (optional)' },
                pinned: { type: 'boolean', description: 'Pin the note' },
                widgets: WIDGETS_SCHEMA,
            },
            required: ['title'],
        },
        async run(args, api) {
            const body = pick(args, ['title', 'content', 'folder', 'pinned']);
            if (args.widgets?.length) Object.assign(body, addWidgets({ content: args.content }, args.widgets).changes);
            const note = await api.post('/api/notes', body);
            return { created: noteFull(note) };
        },
    },
    {
        name: 'add_note_widgets',
        description: 'Add widgets to the end of an existing note, keeping everything already in it. Give the note by id, or by title. If the note is open on the website, that page has to be reloaded before it is changed there, or its next save drops the new widgets.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                title: { type: 'string', description: 'Note title (exact match preferred, otherwise the first title containing it)' },
                widgets: WIDGETS_SCHEMA,
            },
            required: ['widgets'],
        },
        async run(args, api) {
            const note = await findNote(api, args);
            const { added, changes } = addWidgets(note, args.widgets);
            const updated = await api.put(`/api/notes/${note.id}`, changes);
            return { added: added.map(({ id, type, label }) => ({ id, type, title: label || undefined })), note: noteFull(updated) };
        },
    },
    {
        name: 'update_note_widget',
        description: 'Change one widget of a note, such as ticking a checklist item, adding table rows or setting a progress value; everything else stays. Get its id and present fields with get_note first. If the note is open on the website, that page has to be reloaded before it is changed there, or its next save undoes this.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                widgetId: { type: 'string', description: 'Widget id, from get_note' },
                changes: CHANGES_SCHEMA,
            },
            required: ['id', 'widgetId', 'changes'],
        },
        async run(args, api) {
            const note = await findNote(api, { id: requireId(args.id, 'note') });
            const { changes, widget, readers } = changeWidget(note, args.widgetId, args.changes);
            await api.put(`/api/notes/${note.id}`, changes);
            return { updated: widget, formulasUsingTheOldTitle: readers.length ? readers : undefined };
        },
    },
    {
        name: 'delete_note_widget',
        description: 'Remove one widget from a note for good; everything else stays. Get its id with get_note first. If the note is open on the website, that page has to be reloaded before it is changed there, or its next save undoes this.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                widgetId: { type: 'string', description: 'Widget id, from get_note' },
            },
            required: ['id', 'widgetId'],
        },
        async run(args, api) {
            const note = await findNote(api, { id: requireId(args.id, 'note') });
            const { changes, widget, readers } = removeWidget(note, args.widgetId);
            await api.put(`/api/notes/${note.id}`, changes);
            return { deleted: widget, formulasThatUsedIt: readers.length ? readers : undefined };
        },
    },
    {
        name: 'update_note',
        description: 'Change a note: title, body, folder, pinned, archived or definitions. A new body replaces the whole note body (rich blocks such as tables become plain Markdown text), so send the complete text. Widgets given here are added to the end, as with add_note_widgets; to change or remove one, use update_note_widget or delete_note_widget.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                title: { type: 'string' },
                content: { type: 'string', description: 'Complete new body in Markdown' },
                folder: { type: 'string' },
                pinned: { type: 'boolean' },
                archived: { type: 'boolean' },
                definitions: { type: 'string', description: 'FireScript definitions every linked field in the note can use: lines of `let name = value` (functions may share a name as overloads), `struct name = (field : type, ...)`, `enum Name { A, B }` and `type Name = number | string`; no name may be a built-in\'s. Built-in structs (Task, Progress, HabitDay, Session, LoggedDay, TimeOfDay, TimeLeft, ClockTime, Pin, Axes, Point, Card, Milestone) are what widget outputs give, and each name makes one. Replaces the note\'s definitions; send an empty string to clear them.' },
                widgets: WIDGETS_SCHEMA,
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['title', 'content', 'folder', 'pinned', 'archived', 'definitions']);
            if (body.content !== undefined) body.blocks = null; // the editor rebuilds its blocks from the body
            if (args.widgets?.length) {
                if (args.widgets.some((widget) => widget?.id)) throw new Error('A widget with an id is already in the note: change it with update_note_widget. Widgets given here are added as new ones.');
                const note = body.content === undefined ? await findNote(api, { id: requireId(args.id, 'note') }) : { content: body.content };
                Object.assign(body, addWidgets(note, args.widgets).changes);
            }
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            const note = await api.put(`/api/notes/${requireId(args.id, 'note')}`, body);
            return { updated: noteFull(note) };
        },
    },
    {
        name: 'delete_note',
        description: 'Delete a note for good. Consider archiving it with update_note instead.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Note id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/notes/${requireId(args.id, 'note')}`);
            return { deleted: args.id };
        },
    },

    // ----- Tasks -----
    {
        name: 'list_todos',
        description: 'List tasks. By default only open tasks; filter by priority, tag, words, or due date.',
        inputSchema: {
            type: 'object',
            properties: {
                completed: { type: 'boolean', description: 'true for done tasks, false for open tasks (default false)' },
                priority: { type: 'string', enum: ['low', 'medium', 'high'] },
                tag: { type: 'string' },
                search: { type: 'string', description: 'Words in the title or description' },
                dueBefore: { ...DATE, description: 'Only tasks due on or before this date (YYYY-MM-DD)' },
                limit: { type: 'number', description: 'Most tasks to return (default 30)' },
            },
        },
        async run(args, api) {
            const todos = await api.get('/api/todos');
            const completed = args.completed === true;
            const q = lower(args.search).trim();
            const tag = lower(args.tag).trim();
            const matches = todos.filter((t) => {
                if (t.isRecurringMaster) return false;
                if (t.completed !== completed) return false;
                if (args.priority && t.priority !== args.priority) return false;
                if (tag && !t.tags.some((x) => lower(x) === tag)) return false;
                if (args.dueBefore && (!t.dueDate || t.dueDate > args.dueBefore)) return false;
                return !q || lower(t.title).includes(q) || lower(t.description).includes(q);
            });
            if (completed) matches.sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
            return { total: matches.length, todos: matches.slice(0, limitOf(args.limit, 30)).map(todoShape) };
        },
    },
    {
        name: 'create_todo',
        description: 'Add a task. Use dueDate for a deadline and scheduledAt for the day to work on it.',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                link: { type: 'string', description: 'A related URL' },
                priority: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Default medium' },
                dueDate: { ...DATE, description: 'Deadline (YYYY-MM-DD)' },
                scheduledAt: { ...DATE, description: 'Day planned to work on it (YYYY-MM-DD)' },
                estimatedTime: { type: 'number', description: 'Estimated minutes' },
                tags: { type: 'array', items: { type: 'string' } },
                recurrence: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly'], description: 'Repeat; dueDate is the first occurrence' },
                recurrenceDays: {
                    type: 'array',
                    items: { type: 'string', enum: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] },
                    description: 'Weekdays for a weekly task',
                },
                subtasks: { type: 'array', items: { type: 'string' }, description: 'Sub-task titles' },
                contactId: { type: 'string', description: 'Link the task to this networking contact' },
            },
            required: ['title'],
        },
        async run(args, api) {
            const body = pick(args, [
                'title', 'description', 'link', 'priority', 'dueDate', 'scheduledAt', 'estimatedTime', 'tags', 'recurrence', 'recurrenceDays',
            ]);
            if (Array.isArray(args.subtasks)) {
                body.subtasks = args.subtasks
                    .map((title) => String(title || '').trim())
                    .filter(Boolean)
                    .map((title, i) => ({ id: Date.now() + i, title, completed: false }));
            }
            if (args.contactId) Object.assign(body, await contactLink(api, args.contactId));
            const todo = await api.post('/api/todos', body);
            return { created: todoShape(todo) };
        },
    },
    {
        name: 'update_todo',
        description: 'Change a task: mark it done or open, or change its title, description, link, priority, dates, estimate or tags. Pass null for a date to clear it.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Task id' },
                completed: { type: 'boolean' },
                title: { type: 'string' },
                description: { type: 'string' },
                link: { type: 'string' },
                priority: { type: 'string', enum: ['low', 'medium', 'high'] },
                dueDate: { type: ['string', 'null'], description: 'YYYY-MM-DD, or null to clear' },
                scheduledAt: { type: ['string', 'null'], description: 'YYYY-MM-DD, or null to clear' },
                estimatedTime: { type: 'number', description: 'Estimated minutes' },
                tags: { type: 'array', items: { type: 'string' } },
                contactId: { type: ['string', 'null'], description: 'Link the task to this networking contact, or null to unlink it' },
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['completed', 'title', 'description', 'link', 'priority', 'dueDate', 'scheduledAt', 'estimatedTime', 'tags']);
            if (args.contactId !== undefined) {
                Object.assign(body, args.contactId ? await contactLink(api, args.contactId) : { personId: null, personName: null });
            }
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            const todo = await api.put(`/api/todos/${requireId(args.id, 'task')}`, body);
            return { updated: todoShape(todo) };
        },
    },
    {
        name: 'delete_todo',
        description: 'Delete a task for good. To finish a task, use update_todo with completed: true instead.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Task id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/todos/${requireId(args.id, 'task')}`);
            return { deleted: args.id };
        },
    },
    {
        name: 'update_subtasks',
        description: 'Add, tick off, reopen, rename or remove a task\'s sub-tasks. Refer to existing sub-tasks by id or by title. All changes are applied together.',
        inputSchema: {
            type: 'object',
            properties: {
                todoId: { type: 'string', description: 'Task id' },
                add: { type: 'array', items: { type: 'string' }, description: 'Titles of new sub-tasks' },
                complete: { type: 'array', items: { type: 'string' }, description: 'Sub-tasks to tick off' },
                reopen: { type: 'array', items: { type: 'string' }, description: 'Sub-tasks to mark not done' },
                rename: {
                    type: 'array',
                    items: { type: 'object', properties: { subtask: { type: 'string' }, title: { type: 'string' } }, required: ['subtask', 'title'] },
                    description: 'New titles for existing sub-tasks',
                },
                remove: { type: 'array', items: { type: 'string' }, description: 'Sub-tasks to delete' },
            },
            required: ['todoId'],
        },
        async run(args, api) {
            const id = requireId(args.todoId, 'task');
            const todo = (await api.get('/api/todos')).find((t) => t.id === id);
            if (!todo) throw new Error(`No task with id ${id}`);
            const subtasks = (todo.subtasks || []).map((st) => ({ ...st }));
            const find = (ref) => {
                const st = findSubtask(subtasks, ref);
                if (!st) throw new Error(`No sub-task "${ref}" on this task`);
                return st;
            };

            (args.complete || []).forEach((ref) => { find(ref).completed = true; });
            (args.reopen || []).forEach((ref) => { find(ref).completed = false; });
            (args.rename || []).forEach(({ subtask, title }) => {
                const clean = String(title || '').trim();
                if (!clean) throw new Error('A sub-task title cannot be empty');
                find(subtask).title = clean;
            });
            const removed = new Set((args.remove || []).map((ref) => find(ref)));
            const next = subtasks.filter((st) => !removed.has(st));
            (args.add || []).map((t) => String(t || '').trim()).filter(Boolean).forEach((title, i) => {
                next.push({ id: Date.now() + i, title, completed: false });
            });

            const updated = await api.put(`/api/todos/${id}`, { subtasks: next });
            const list = updated.subtasks || [];
            return { todoId: id, title: updated.title, done: list.filter((st) => st.completed).length, total: list.length, subtasks: list };
        },
    },

    // ----- Reminders -----
    {
        name: 'list_reminders',
        description: 'Reminders (birthdays, bills, appointments...) with the next date each falls on, soonest first. By default all of them; withinDays limits to those coming up.',
        inputSchema: {
            type: 'object',
            properties: {
                withinDays: { type: 'number', description: 'Only reminders whose next date is within this many days (0 = today)' },
                dueOnly: { type: 'boolean', description: 'Only reminders inside their own warning window (what the dashboard shows)' },
                search: { type: 'string', description: 'Words in the title or note' },
            },
        },
        async run(args, api) {
            let list;
            if (args.dueOnly) list = await upcomingReminders(api);
            else if (args.withinDays !== undefined) list = await upcomingReminders(api, Math.max(0, Number(args.withinDays) || 0));
            else {
                list = (await api.get('/api/reminders')).map((r) => reminderShape(r));
                list.sort((a, b) => (a.nextDate === null) - (b.nextDate === null) || String(a.nextDate).localeCompare(String(b.nextDate)));
            }
            const q = lower(args.search).trim();
            if (q) list = list.filter((r) => lower(r.title).includes(q) || lower(r.note).includes(q));
            return { total: list.length, today: today(), reminders: list };
        },
    },
    {
        name: 'create_reminder',
        description: 'Add a reminder. For a birthday use repeat yearly with the birth date (or any year). leadDays is how many days ahead the dashboard starts showing it.',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string' },
                date: { ...DATE, description: 'The date, or the first date for a repeating reminder (YYYY-MM-DD)' },
                repeat: { type: 'string', enum: REMINDER_REPEATS, description: 'Default none' },
                leadDays: { type: 'number', description: 'Days of warning, 0-60 (default 3)' },
                note: { type: 'string' },
            },
            required: ['title', 'date'],
        },
        async run(args, api) {
            const reminder = await api.post('/api/reminders', pick(args, ['title', 'date', 'repeat', 'leadDays', 'note']));
            return { created: reminderShape(reminder) };
        },
    },
    {
        name: 'update_reminder',
        description: 'Change a reminder\'s title, date, repeat, warning days or note.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Reminder id' },
                title: { type: 'string' },
                date: DATE,
                repeat: { type: 'string', enum: REMINDER_REPEATS },
                leadDays: { type: 'number' },
                note: { type: 'string' },
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['title', 'date', 'repeat', 'leadDays', 'note']);
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            const reminder = await api.put(`/api/reminders/${requireId(args.id, 'reminder')}`, body);
            return { updated: reminderShape(reminder) };
        },
    },
    {
        name: 'delete_reminder',
        description: 'Delete a reminder for good.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Reminder id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/reminders/${requireId(args.id, 'reminder')}`);
            return { deleted: args.id };
        },
    },

    // ----- Budget -----
    {
        name: 'get_budget_summary',
        description: 'Totals for income (by type), expenses (by category) and the net, for all time, a year, or a month. For month-by-month trends use get_budget_trends.',
        inputSchema: {
            type: 'object',
            properties: {
                year: { type: 'number', description: 'e.g. 2026' },
                month: { type: 'number', description: '1-12 (needs year)' },
            },
        },
        async run(args, api) {
            return budgetSummary(api, { year: args.year, month: args.year ? args.month : undefined });
        },
    },
    {
        name: 'get_budget_trends',
        description: 'Month-by-month income, expenses, net and top spending categories, oldest first.',
        inputSchema: {
            type: 'object',
            properties: {
                monthsBack: { type: 'number', description: 'Only the most recent N months' },
                year: { type: 'number', description: 'Only this year' },
            },
        },
        async run(args, api) {
            const [expenses, income] = await Promise.all([api.get('/api/budget/expenses'), api.get('/api/budget/income')]);
            const months = new Map();
            const month = (key) => {
                if (!months.has(key)) months.set(key, { month: key, income: 0, expenses: 0, categories: {} });
                return months.get(key);
            };
            expenses.forEach((e) => {
                const key = dateKey(e.date)?.slice(0, 7);
                if (!key || (args.year && !key.startsWith(`${args.year}-`))) return;
                const m = month(key);
                m.expenses += Number(e.cost) || 0;
                const cat = e.category || 'Uncategorized';
                m.categories[cat] = (m.categories[cat] || 0) + (Number(e.cost) || 0);
            });
            income.forEach((i) => {
                const key = dateKey(i.date)?.slice(0, 7);
                if (!key || (args.year && !key.startsWith(`${args.year}-`))) return;
                month(key).income += Number(i.value) || 0;
            });
            let keys = [...months.keys()].sort();
            if (args.monthsBack > 0) keys = keys.slice(-Math.floor(args.monthsBack));
            const trends = keys.map((key) => {
                const m = months.get(key);
                return {
                    month: key,
                    income: round2(m.income),
                    expenses: round2(m.expenses),
                    net: round2(m.income - m.expenses),
                    topCategories: Object.fromEntries(
                        Object.entries(m.categories).sort(([, a], [, b]) => b - a).slice(0, 5).map(([k, v]) => [k, round2(v)])
                    ),
                };
            });
            const totalExpenses = trends.reduce((s, m) => s + m.expenses, 0);
            return {
                months: trends.length,
                averageMonthlyExpenses: trends.length ? round2(totalExpenses / trends.length) : 0,
                trends,
            };
        },
    },
    {
        name: 'list_expenses',
        description: 'List expenses, newest first, optionally by category, words in the item, or date range.',
        inputSchema: {
            type: 'object',
            properties: {
                category: { type: 'string' },
                search: { type: 'string', description: 'Words in the item' },
                from: { ...DATE, description: 'On or after (YYYY-MM-DD)' },
                to: { ...DATE, description: 'On or before (YYYY-MM-DD)' },
                limit: { type: 'number', description: 'Most entries to return (default 20)' },
            },
        },
        async run(args, api) {
            const expenses = await api.get('/api/budget/expenses');
            const q = lower(args.search).trim();
            const matches = expenses.filter((e) =>
                inPeriod(e.date, args) &&
                (!args.category || lower(e.category) === lower(args.category).trim()) &&
                (!q || lower(e.item).includes(q))
            );
            return {
                total: matches.length,
                totalCost: round2(matches.reduce((s, e) => s + (Number(e.cost) || 0), 0)),
                expenses: matches.slice(0, limitOf(args.limit, 20, 500)).map(expenseShape),
            };
        },
    },
    {
        name: 'add_expense',
        description: 'Record an expense. Use a category already in use where one fits (see get_budget_summary).',
        inputSchema: {
            type: 'object',
            properties: {
                item: { type: 'string', description: 'What it was' },
                category: { type: 'string' },
                cost: { type: 'number', description: 'Amount (not negative)' },
                date: { ...DATE, description: 'YYYY-MM-DD (default today)' },
            },
            required: ['item', 'category', 'cost'],
        },
        async run(args, api) {
            const saved = await api.post('/api/budget/expenses', { ...pick(args, ['item', 'category', 'cost']), date: args.date || today() });
            return { created: { ...saved, date: dateKey(saved.date) } };
        },
    },
    {
        name: 'list_income',
        description: 'List income entries, newest first.',
        inputSchema: {
            type: 'object',
            properties: {
                type: { type: 'string', enum: INCOME_TYPES },
                from: { ...DATE, description: 'On or after (YYYY-MM-DD)' },
                to: { ...DATE, description: 'On or before (YYYY-MM-DD)' },
                limit: { type: 'number', description: 'Most entries to return (default 20)' },
            },
        },
        async run(args, api) {
            const income = await api.get('/api/budget/income');
            const matches = income.filter((i) => inPeriod(i.date, args) && (!args.type || i.type === args.type));
            return {
                total: matches.length,
                totalValue: round2(matches.reduce((s, i) => s + (Number(i.value) || 0), 0)),
                income: matches.slice(0, limitOf(args.limit, 20, 500)).map(incomeShape),
            };
        },
    },
    {
        name: 'add_income',
        description: 'Record money received. Types: income (earned, e.g. salary), repayment (money paid back), injection (capital added). Default repayment, as on the website.',
        inputSchema: {
            type: 'object',
            properties: {
                item: { type: 'string', description: 'Source or description' },
                value: { type: 'number', description: 'Amount (not negative)' },
                type: { type: 'string', enum: INCOME_TYPES },
                date: { ...DATE, description: 'YYYY-MM-DD (default today)' },
            },
            required: ['item', 'value'],
        },
        async run(args, api) {
            const saved = await api.post('/api/budget/income', { ...pick(args, ['item', 'value', 'type']), date: args.date || today() });
            return { created: { ...saved, date: dateKey(saved.date) } };
        },
    },
    {
        name: 'update_expense',
        description: 'Correct an expense: its item, category, cost or date. Find the id with list_expenses. Serial numbers are renumbered by date afterwards, as on the website.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Expense id' },
                item: { type: 'string' },
                category: { type: 'string' },
                cost: { type: 'number', description: 'Amount (not negative)' },
                date: DATE,
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['item', 'category', 'cost', 'date']);
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            return { updated: expenseShape(await api.put(`/api/budget/expenses/${requireId(args.id, 'expense')}`, body)) };
        },
    },
    {
        name: 'delete_expense',
        description: 'Delete an expense for good. The rest are renumbered.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Expense id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/budget/expenses/${requireId(args.id, 'expense')}`);
            return { deleted: args.id };
        },
    },
    {
        name: 'update_income',
        description: 'Correct an income entry: its item, value, type or date. Find the id with list_income.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Income entry id' },
                item: { type: 'string' },
                value: { type: 'number', description: 'Amount (not negative)' },
                type: { type: 'string', enum: INCOME_TYPES },
                date: DATE,
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['item', 'value', 'type', 'date']);
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            return { updated: incomeShape(await api.put(`/api/budget/income/${requireId(args.id, 'income')}`, body)) };
        },
    },
    {
        name: 'delete_income',
        description: 'Delete an income entry for good. The rest are renumbered.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Income entry id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/budget/income/${requireId(args.id, 'income')}`);
            return { deleted: args.id };
        },
    },
    {
        name: 'get_budget_stats',
        description: 'The budget page\'s own figures: funds and spending, real spend per month, months of money left, this month and this ayana (6-month period) against their budgets, spending by category, and typical transaction sizes.',
        inputSchema: { type: 'object', properties: {} },
        async run(args, api) {
            const { chartData, ...stats } = await api.get('/api/budget/stats');
            const { repayments, otherIncome, ...funds } = stats.funds || {};
            return { ...stats, funds };
        },
    },
    {
        name: 'get_budget_plan',
        description: 'The budget planner: for each ayana (6-month period), its budgeted total, the budget for each month, and the planned items. Newest first.',
        inputSchema: {
            type: 'object',
            properties: { ayanaNumber: { type: 'number', description: 'Only this ayana' } },
        },
        async run(args, api) {
            let plans = await api.get('/api/budget/planner');
            if (args.ayanaNumber !== undefined) plans = plans.filter((p) => Number(p.ayanaNumber) === Number(args.ayanaNumber));
            return {
                plans: plans.map((p) => ({
                    id: p.id,
                    ayanaNumber: p.ayanaNumber,
                    ayanaBudgeted: p.ayanaBudgeted,
                    monthlyBudgeted: p.monthlyBudgeted,
                    plannedItems: (p.monthlyItems || []).map(({ month, item, category, amount }) => ({ month, item, category, amount })),
                })),
            };
        },
    },

    // ----- Contacts -----
    {
        name: 'search_contacts',
        description: 'Search networking contacts by name, company, role, notes, tags or where you met; filter by tag, category or follow-up state.',
        inputSchema: {
            type: 'object',
            properties: {
                search: { type: 'string' },
                tag: { type: 'string' },
                category: { type: 'string' },
                followUp: { type: 'string', enum: ['overdue', 'upcoming', 'none'], description: 'overdue: follow-up date passed; upcoming: today or later; none: no follow-up' },
                limit: { type: 'number', description: 'Most contacts to return (default 20)' },
            },
        },
        async run(args, api) {
            const query = new URLSearchParams({ sort: 'nextFollowUp', ...pick(args, ['search', 'tag', 'category', 'followUp']) });
            const { people } = await api.get(`/api/networking/people?${query}`);
            return { total: people.length, contacts: people.slice(0, limitOf(args.limit, 20)).map(contactSummary) };
        },
    },
    {
        name: 'get_contact',
        description: 'Full details of one contact and their interaction history, by id or name.',
        inputSchema: {
            type: 'object',
            properties: { id: { type: 'string', description: 'Contact id' }, name: { type: 'string', description: 'Contact name' } },
        },
        async run(args, api) {
            const { person, interactions } = await findContact(api, args);
            const { avatar, syncTodo, todoId, ...details } = person;
            return { ...details, interactions: interactions.map(interactionShape) };
        },
    },
    {
        name: 'create_contact',
        description: 'Add a person to the networking contacts.',
        inputSchema: {
            type: 'object',
            properties: {
                name: { type: 'string' },
                role: { type: 'string' },
                company: { type: 'string' },
                email: { type: 'string' },
                phone: { type: 'string' },
                location: { type: 'string' },
                website: { type: 'string' },
                linkedin: { type: 'string' },
                howMet: { type: 'string' },
                whereMet: { type: 'string' },
                category: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
                notes: { type: 'string' },
                nextFollowUpAt: { ...DATE, description: 'Follow-up date (YYYY-MM-DD)' },
                followUpNotes: { type: 'string', description: 'What the follow-up is about' },
            },
            required: ['name'],
        },
        async run(args, api) {
            const person = await api.post('/api/networking/people', pick(args, [
                'name', 'role', 'company', 'email', 'phone', 'location', 'website', 'linkedin', 'howMet', 'whereMet',
                'category', 'tags', 'notes', 'nextFollowUpAt', 'followUpNotes',
            ]));
            return { created: contactSummary(person) };
        },
    },
    {
        name: 'update_contact',
        description: 'Change a contact\'s details or follow-up. Set followUpStatus to completed when a follow-up is done; nextFollowUpAt null clears it. If the contact has a linked follow-up task, it is updated too.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Contact id' },
                name: { type: 'string' },
                role: { type: 'string' },
                company: { type: 'string' },
                email: { type: 'string' },
                phone: { type: 'string' },
                location: { type: 'string' },
                website: { type: 'string' },
                linkedin: { type: 'string' },
                howMet: { type: 'string' },
                whereMet: { type: 'string' },
                category: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
                notes: { type: 'string' },
                nextFollowUpAt: { type: ['string', 'null'], description: 'YYYY-MM-DD, or null to clear' },
                followUpNotes: { type: 'string' },
                followUpStatus: { type: 'string', enum: ['pending', 'completed', 'none'] },
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, [
                'name', 'role', 'company', 'email', 'phone', 'location', 'website', 'linkedin', 'howMet', 'whereMet',
                'category', 'tags', 'notes', 'followUpNotes', 'followUpStatus',
            ]);
            if (args.nextFollowUpAt !== undefined) {
                body.nextFollowUpAt = args.nextFollowUpAt || null;
                body.followUpDueDate = args.nextFollowUpAt || null;
                if (args.followUpStatus === undefined) body.followUpStatus = args.nextFollowUpAt ? 'pending' : 'none';
            }
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            const { person } = await api.put(`/api/networking/people/${requireId(args.id, 'contact')}`, body);
            return { updated: contactSummary(person) };
        },
    },
    {
        name: 'log_interaction',
        description: 'Record a conversation or meeting with a contact. Optionally set their next follow-up date.',
        inputSchema: {
            type: 'object',
            properties: {
                personId: { type: 'string', description: 'Contact id' },
                summary: { type: 'string', description: 'What happened, in a sentence or two' },
                type: { type: 'string', enum: INTERACTION_TYPES, description: 'Default meeting' },
                date: { ...DATE, description: 'YYYY-MM-DD (default today)' },
                notes: { type: 'string', description: 'Longer notes' },
                nextFollowUpAt: { ...DATE, description: 'Next follow-up date (YYYY-MM-DD)' },
                followUpNotes: { type: 'string', description: 'What to follow up about' },
            },
            required: ['personId', 'summary'],
        },
        async run(args, api) {
            const personId = requireId(args.personId, 'contact');
            const interaction = await api.post('/api/networking/interactions', {
                personId,
                ...pick(args, ['summary', 'type', 'notes', 'followUpNotes']),
                date: args.date || today(),
            });
            let followUp;
            if (args.nextFollowUpAt) {
                const body = { nextFollowUpAt: args.nextFollowUpAt, followUpDueDate: args.nextFollowUpAt, followUpStatus: 'pending' };
                if (args.followUpNotes) body.followUpNotes = args.followUpNotes;
                const { person } = await api.put(`/api/networking/people/${personId}`, body);
                followUp = { nextFollowUpAt: person.nextFollowUpAt, followUpNotes: person.followUpNotes || undefined };
            }
            return { logged: interactionShape(interaction), followUp };
        },
    },
    {
        name: 'update_interaction',
        description: 'Correct a logged interaction: date, type, summary or notes. Interaction ids come from get_contact.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Interaction id' },
                date: DATE,
                type: { type: 'string', enum: INTERACTION_TYPES },
                summary: { type: 'string' },
                notes: { type: 'string' },
                followUpNotes: { type: 'string' },
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['date', 'type', 'summary', 'notes', 'followUpNotes']);
            if (!Object.keys(body).length) throw new Error('Nothing to change');
            return { updated: interactionShape(await api.put(`/api/networking/interactions/${requireId(args.id, 'interaction')}`, body)) };
        },
    },
    {
        name: 'delete_interaction',
        description: 'Delete a logged interaction for good. The contact\'s last-contact date is recalculated.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Interaction id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/networking/interactions/${requireId(args.id, 'interaction')}`);
            return { deleted: args.id };
        },
    },
    {
        name: 'delete_contact',
        description: 'Delete a contact and all their logged interactions for good. Tasks linked to them are kept but unlinked. Confirm with the user first.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Contact id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/networking/people/${requireId(args.id, 'contact')}`);
            return { deleted: args.id };
        },
    },

    // ----- Dictionary -----
    {
        name: 'look_up_word',
        description: 'What a word means, in English or Kannada, from Wiktionary, and from Alar for Kannada words; in Kannada, from the dictionaries of the University of Mysore and the Kannada Sahitya Parishat first. Inflected words are found under their listed form.',
        inputSchema: {
            type: 'object',
            properties: {
                word: { type: 'string', description: 'A word or short phrase in any language' },
                meaningsIn: { type: 'string', enum: ['en', 'kn'], description: 'Language of the meanings (default en). In kn, words that no dictionary explains in Kannada still come in English.' },
            },
            required: ['word'],
        },
        async run(args, api) {
            return api.get(`/api/dictionary?word=${encodeURIComponent(String(args.word || ''))}&in=${args.meaningsIn === 'kn' ? 'kn' : 'en'}`);
        },
    },

    // ----- Library -----
    {
        name: 'list_library',
        description: 'List the Library: websites and videos saved to read or watch later, and PDFs, pictures, sound and video kept as files. Newest first. Files come with name, type and size, not their contents. hasAudio: the PDF can be listened to.',
        inputSchema: {
            type: 'object',
            properties: {
                search: { type: 'string', description: 'Only items whose name, site, description, address or tags contain this text' },
                tag: { type: 'string', description: 'Only items with this tag' },
                folder: { type: 'string', description: 'Only items in this folder (subfolders included)' },
                status: { type: 'string', enum: ['unread', 'read', 'audio', 'all'], description: 'Default: all. audio: PDFs that can be listened to' },
                limit: { type: 'number', description: 'Most items to return (default 50)' },
            },
        },
        async run(args, api) {
            const items = await api.get('/api/library');
            const folder = String(args.folder || '').replace(/^\/+|\/+$/g, '');
            const matches = items.filter((i) =>
                (!args.search || lower([i.name, i.site, i.description, i.url, ...i.tags].join(' ')).includes(lower(args.search)))
                && (!args.tag || i.tags.some((tag) => lower(tag) === lower(args.tag)))
                && (!folder || i.folder === folder || i.folder.startsWith(`${folder}/`))
                && (args.status === 'read' ? i.read : args.status === 'unread' ? !i.read : args.status === 'audio' ? Boolean(i.hasAudio) : true));
            return { total: matches.length, items: matches.slice(0, limitOf(args.limit, 50)).map(libraryShape) };
        },
    },
    {
        name: 'save_to_library',
        description: 'Save a web page, video or online PDF to the Library to read or watch later. The title, description and picture are read from the page; a PDF is downloaded and kept (up to 200 MB). If it could not be, only the link is saved and pdfProblem says why. Saving an address again returns the one already there.',
        inputSchema: {
            type: 'object',
            properties: { url: { type: 'string', description: 'Web address' }, name: { type: 'string', description: 'Title to use instead of the page\'s own' }, tags: { type: 'array', items: { type: 'string' }, description: 'Added to any it already has' }, folder: { type: 'string', description: 'Folder to put it in, e.g. "Work" (optional)' } },
            required: ['url'],
        },
        async run(args, api) {
            const { existed, pdfProblem, ...item } = await api.post('/api/library', { url: String(args.url || ''), ...pick(args, ['name', 'tags', 'folder']) });
            return { [existed ? 'alreadySaved' : 'saved']: libraryShape(item), pdfProblem };
        },
    },
    {
        name: 'update_library_item',
        description: 'Rename a Library item, mark it read or unread, change its tags, or move it to a folder.',
        inputSchema: {
            type: 'object',
            properties: { id: { type: 'string', description: 'Library item id' }, name: { type: 'string', description: 'New name' }, read: { type: 'boolean' }, tags: { type: 'array', items: { type: 'string' }, description: 'Replaces all its tags' }, folder: { type: 'string', description: 'Folder to move it to; a new name makes that folder, and an empty text takes it out of its folder' } },
            required: ['id'],
        },
        async run(args, api) {
            return { updated: libraryShape(await api.put(`/api/library/${requireId(args.id, 'library item')}`, pick(args, ['name', 'read', 'tags', 'folder']))) };
        },
    },
    {
        name: 'delete_library_item',
        description: 'Delete a saved link or an uploaded file from the Library for good. Confirm with the user first.',
        inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Library item id' } }, required: ['id'] },
        async run(args, api) {
            await api.delete(`/api/library/${requireId(args.id, 'library item')}`);
            return { deleted: args.id };
        },
    },

    // ----- Screen time -----
    {
        name: 'get_screen_time',
        description: 'Time spent in each desktop app and website, recorded by the desktop app: totals, time by the user\'s own categories ("Other" is what has none), by day and by hour, in minutes. At most 92 days at once.',
        inputSchema: {
            type: 'object',
            properties: {
                from: { ...DATE, description: 'First day' },
                to: { ...DATE, description: 'Last day (default: same as from)' },
                limit: { type: 'number', description: 'Most apps and websites to return (default 25)' },
            },
            required: ['from'],
        },
        async run(args, api) {
            const from = String(args.from);
            const to = String(args.to || from);
            if ((new Date(to) - new Date(from)) / 86400000 > 91) throw new Error('Ask for at most 92 days at once');
            const { days, settings } = await api.get(`/api/screen-time?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
            const { total, categories, hours, perDay, items } = summarizeScreenTime(days, settings);
            const names = { ...Object.fromEntries(settings.categories.map(({ id, name }) => [id, name])), [NO_CATEGORY]: 'Other' };
            const minutes = (seconds) => Math.round(seconds / 60);
            const each = (times) => Object.fromEntries(Object.entries(times).map(([id, s]) => [names[id], minutes(s)]));
            return {
                from,
                to,
                totalMinutes: minutes(total),
                minutesByCategory: each(categories),
                minutesByDay: Object.fromEntries(Object.entries(perDay).sort().map(([day, times]) => [day, each(times)])),
                minutesByHour: Object.fromEntries(hours.map((s, hour) => [hour, minutes(s)]).filter(([, m]) => m)),
                items: items.slice(0, limitOf(args.limit, 25)).map((i) => ({
                    key: i.key, name: i.name, category: names[i.category], minutes: minutes(i.seconds), dailyLimitMinutes: i.limit || undefined,
                })),
            };
        },
    },
    {
        name: 'update_screen_time_item',
        description: 'Change one app or website in screen time: its category, or a daily limit after which the desktop app shows a notification. Keys come from get_screen_time.',
        inputSchema: {
            type: 'object',
            properties: {
                key: { type: 'string', description: 'Such as "site:youtube.com" or "app:code"' },
                category: { type: 'string', description: 'The name of a category. A new name adds that category; "Other" takes it out of its category.' },
                dailyLimitMinutes: { type: 'number', description: '0 removes the limit' },
            },
            required: ['key'],
        },
        async run(args, api) {
            const item = pick({ ...args, limit: args.dailyLimitMinutes }, ['key', 'limit']);
            if (args.category !== undefined) {
                const name = String(args.category).trim();
                item.category = NO_CATEGORY;
                if (name && lower(name) !== NO_CATEGORY) {
                    const found = (await screenTimeCategories(api)).find((c) => lower(c.name) === lower(name));
                    item.category = found?.id
                        || (await api.put('/api/screen-time/settings', { category: { name } })).categories.at(-1).id;
                }
            }
            const { categories, items } = await api.put('/api/screen-time/settings', { item });
            const saved = items.find((i) => i.key === String(args.key).trim().toLowerCase());
            if (!saved) return { updated: { key: args.key, note: 'back to its defaults' } };
            const category = categories.find(({ id }) => id === saved.category)?.name || 'Other';
            return { updated: { key: saved.key, category, dailyLimitMinutes: saved.limit } };
        },
    },
    {
        name: 'update_screen_time_category',
        description: 'Rename or delete one of the user\'s screen time categories. Apps and websites in a deleted category go to Other. To add one, use update_screen_time_item.',
        inputSchema: {
            type: 'object',
            properties: {
                name: { type: 'string', description: 'Its name now' },
                newName: { type: 'string' },
                delete: { type: 'boolean' },
            },
            required: ['name'],
        },
        async run(args, api) {
            const found = (await screenTimeCategories(api)).find((c) => lower(c.name) === lower(args.name).trim());
            if (!found) throw new Error('No such category');
            const change = args.delete ? { removeCategory: found.id } : { category: { id: found.id, name: args.newName } };
            const { categories } = await api.put('/api/screen-time/settings', change);
            return { categories: categories.map(({ name }) => name) };
        },
    },

    // ----- Website content -----
    {
        name: 'list_site_pages',
        description: 'List every page of the website with its full URL: the public pages, each public blog post and research article, and the admin pages (marked admin: true). Same list as /sitemap.xml shows a signed-in admin. External (Substack) posts are not included.',
        inputSchema: {
            type: 'object',
            properties: { includeAdmin: { type: 'boolean', description: 'Include the admin pages (default true)' } },
        },
        async run(args, api) {
            const { pages } = await api.get('/api/site/pages');
            return args.includeAdmin === false ? pages.filter((p) => !p.admin) : pages;
        },
    },
    {
        name: 'get_cms_content',
        description: 'Read one section of the public website\'s content (as JSON).',
        inputSchema: { type: 'object', properties: { type: { type: 'string', enum: CMS_TYPES } }, required: ['type'] },
        async run(args, api) {
            if (!CMS_TYPES.includes(args.type)) throw new Error(`type must be one of ${CMS_TYPES.join(', ')}`);
            return api.get(`/api/cms/content?type=${encodeURIComponent(args.type)}`);
        },
    },
    {
        name: 'list_cms_images',
        description: 'List the pictures the website\'s content can use: the ones uploaded in the CMS and the ones that come with the site. Put a picture\'s url in the content (such as the photo in "about") to show it. New pictures are uploaded on the CMS page.',
        inputSchema: { type: 'object', properties: { search: { type: 'string', description: 'Only pictures whose name contains this text' } } },
        async run(args, api) {
            const { images } = await api.get('/api/cms/upload?folder=all');
            return images.filter((i) => !args.search || lower(i.filename).includes(lower(args.search)))
                .map(({ filename, folder, url, size }) => ({ name: filename, folder, url, size }));
        },
    },
    {
        name: 'update_cms_content',
        description: 'Replace one section of the public website\'s content. This publishes immediately: read it with get_cms_content first, change only what is needed, and send the whole section back in the same shape. Text fields usually have both en and kn versions. For "now" (the Collections pages): sections of items { id, text: {en, kn}, url, date: YYYY-MM-DD (the day it was added), note?: {en, kn} (why it mattered), featured?: true (also shown on the home page) }; each section\'s 10 newest items by date are the current picks at /collections/now, and older ones show in the archive at /collections/archive (no flag to set: adding an 11th item moves the oldest to the archive, so keep old items instead of deleting them); set updatedAt to today when you change it. For "updates" (life updates at /updates, a timeline by month; the 3 newest also show on the home page): { heading, intro, updatedAt, items }, with the same kind of items and no sections. For "konami" (the hidden platformer): an array of levels { id, name, width, height, ground, things, nameKn?, scenery?, place?, chase?, bombs?, story?, stones?, ending? }. ground and things are two layers of the same size: arrays of height strings (16 to 48 rows, top to bottom; 16 rows fill the screen), each width characters, with . for empty. ground is what the world is made of: # stone (blasts break it, except the bottom row), % loose earth, X chest, O oil pot that explodes, M black stone that never breaks, D red gate and N blue gate (shut until their colour is on), d and n the reverse (open until it is on); a gap in the bottom row is a deadly pit. things is what is in it: P start (one), F finish (one), K checkpoint, A inscription (shows its own words, from stones), & palm leaf (the finish opens only when all are gathered), * lamp (burns ten seconds when touched; the finish opens once all burn together), Y copper plates (at most one; to be carried to the finish), @ captive in a cage (the finish opens only when all are free; a dash, pound, spear or blast breaks a cage), g stone guardian (at most one, a lion 3 cells wide and high that needs room and walls round it; the finish opens once it is beaten: it runs at the player, is dazed when it hits a wall, and can then be jumped on, three times), = thin platform, H moving platform, V lift, B crumbling platform, L ladder, ~ end of a rope (they are tied in pairs, each to the nearest one on its right, at most 40 columns away; the player slides down it), a tame elephant the player can ride (breaks stone with a dash, walks over spikes, holds plates down, needs openings 2 cells high, cannot climb), > and < stone mouths that shoot arrows to the right and to the left, S drum that throws up whoever lands on it, ^ spikes, Q stone block to push, T red plate and U blue plate (on while something rests on every plate of the colour), I red lever and J blue lever (they lean left at first; pushed over to the right, a lever switches its colour, and pushed back it switches again), enemies E lion that walks, W goose that flies, R elephant that charges, Z makara with spines, rewards C coin, 1 shield, 2 lodestone, 3 rush, 4 fire pot, 5 spear, 6 chisel. Only rewards may be in a cell that has ground: they are buried and have to be dug out. scenery is the time of day: dawn, morning, noon, afternoon, sunset, dusk, night or midnight (the sky moves on towards the next as the level is crossed); place is kadamba, village, ellora or manyakheta (ground, buildings and background); chase is slow or fast (the ground falls away behind the player); bombs (0 to 9) is how many fire pots the player starts the level with, 3 or more if left out. nameKn is the name in Kannada. story (a card shown before the level) and ending (shown when the last level is done) are texts { en, kn }. stones is what the inscriptions say, one for each A in things, found by its cell: [{ c, r, en, kn }], c and r being its column and row, counted from 0; when an A is moved, added or removed, or rows are added on top, change stones to match.',
        inputSchema: {
            type: 'object',
            properties: {
                type: { type: 'string', enum: CMS_TYPES },
                data: { description: 'The complete section, same shape as get_cms_content returns' },
            },
            required: ['type', 'data'],
        },
        async run(args, api) {
            if (!CMS_TYPES.includes(args.type)) throw new Error(`type must be one of ${CMS_TYPES.join(', ')}`);
            if (args.data === undefined || args.data === null) throw new Error('data is required');
            if (args.type === 'konami') {
                if (!Array.isArray(args.data)) throw new Error('konami data must be an array of levels');
                await api.post('/api/konami/levels', { levels: args.data });
            } else {
                await api.post('/api/cms/content', { type: args.type, data: args.data });
            }
            return { saved: args.type };
        },
    },
];

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------

const RESOURCES = [
    {
        uri: 'website://todos/active',
        name: 'Open tasks',
        description: 'All open tasks',
        mimeType: 'application/json',
        read: async (api) => (await activeTodos(api)).map(todoShape),
    },
    {
        uri: 'website://notes/recent',
        name: 'Recent notes',
        description: 'Pinned notes and the 20 most recently changed notes',
        mimeType: 'text/markdown',
        read: async (api) => {
            const notes = (await api.get('/api/notes')).filter((n) => !n.archived);
            const list = [...notes.filter((n) => n.pinned), ...notes.filter((n) => !n.pinned).slice(0, 20)];
            if (!list.length) return 'No notes yet.';
            return list
                .map((n) => `## ${n.pinned ? '(pinned) ' : ''}${n.title}\n${n.folder ? `Folder: ${n.folder}\n` : ''}Id: ${n.id}\n\n${n.content || '(empty)'}`)
                .join('\n\n---\n\n');
        },
    },
    {
        uri: 'website://budget/summary',
        name: 'Budget summary',
        description: 'All-time and this month\'s income, expenses and net',
        mimeType: 'application/json',
        read: async (api) => {
            const now = new Date();
            return {
                allTime: await budgetSummary(api),
                thisMonth: await budgetSummary(api, { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 }),
            };
        },
    },
    {
        uri: 'website://reminders/upcoming',
        name: 'Upcoming reminders',
        description: 'Reminders coming up in the next 30 days, soonest first',
        mimeType: 'application/json',
        read: async (api) => {
            const list = await upcomingReminders(api, 30);
            return list.length ? list : 'No reminders in the next 30 days.';
        },
    },
    {
        uri: 'website://crm/followups',
        name: 'Follow-ups',
        description: 'Contacts with an open follow-up, soonest first',
        mimeType: 'application/json',
        read: followUps,
    },
];

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

const PROMPTS = [
    {
        name: 'daily_briefing',
        description: 'A short briefing for today: tasks due or scheduled, reminders, follow-ups, and pinned notes',
        arguments: [],
        async build(args, api) {
            const now = today();
            const [todos, contacts, notes, reminders] = await Promise.all([
                activeTodos(api), followUps(api), api.get('/api/notes'), upcomingReminders(api),
            ]);
            const dueNow = todos.filter((t) => (t.dueDate && t.dueDate <= now) || (t.scheduledAt && t.scheduledAt <= now));
            const pinned = notes.filter((n) => n.pinned && !n.archived);
            const data = {
                date: now,
                tasksDueOrScheduled: dueNow.map(todoShape),
                otherOpenTasks: todos.length - dueNow.length,
                reminders,
                followUpsDue: contacts.filter((c) => c.nextFollowUpAt <= now),
                pinnedNotes: pinned.map((n) => ({ title: n.title, snippet: snippet(n.content, 160) })),
            };
            return {
                description: 'Daily briefing',
                messages: [{
                    role: 'user',
                    content: {
                        type: 'text',
                        text: `Give me a short briefing for today: what is due or planned, reminders coming up, who I should follow up with, and anything from my pinned notes worth keeping in mind. Overdue items first.\n\n${JSON.stringify(data, null, 2)}`,
                    },
                }],
            };
        },
    },
    {
        name: 'contact_prep',
        description: 'Notes to prepare for a conversation with a contact',
        arguments: [{ name: 'contactName', description: 'Name of the contact', required: true }],
        async build(args, api) {
            const { person, interactions } = await findContact(api, { name: args.contactName });
            const { avatar, syncTodo, todoId, ...details } = person;
            return {
                description: `Preparing to meet ${person.name}`,
                messages: [{
                    role: 'user',
                    content: {
                        type: 'text',
                        text: `Help me prepare to talk with ${person.name}: who they are, what we discussed before, open follow-ups, and a few good things to ask or mention.\n\n${JSON.stringify({ ...details, interactions: interactions.map(interactionShape) }, null, 2)}`,
                    },
                }],
            };
        },
    },
];

// ---------------------------------------------------------------------------
// Running them
// ---------------------------------------------------------------------------

const toolDefinitions = () => TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
const resourceDefinitions = () => RESOURCES.map(({ uri, name, description, mimeType }) => ({ uri, name, description, mimeType }));
const promptDefinitions = () => PROMPTS.map(({ name, description, arguments: args }) => ({ name, description, arguments: args }));

const asText = (value) => (typeof value === 'string' ? value : JSON.stringify(value, null, 2));

// A field that is not known would otherwise be dropped, and the change look saved
function checkFields(tool, args) {
    const known = Object.keys(tool.inputSchema.properties || {});
    const unknown = Object.keys(args).filter((name) => !known.includes(name));
    if (unknown.length) throw new Error(`${tool.name} has no ${unknown.join(', ')}, so nothing was done. ${known.length ? `It takes: ${known.join(', ')}.` : 'It takes no fields.'}`);
}

// Never throws: errors come back as an MCP tool error the model can read and act on
async function callTool(name, args = {}) {
    const tool = TOOLS.find((t) => t.name === name);
    if (!tool) return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
    try {
        checkFields(tool, args || {});
        const result = await tool.run(args || {}, createInternalApi());
        return { content: [{ type: 'text', text: asText(result) }] };
    } catch (err) {
        const message = err instanceof ApiError ? `${err.message} (HTTP ${err.status})` : err.message;
        return { isError: true, content: [{ type: 'text', text: message || 'Tool failed' }] };
    }
}

async function readResource(uri) {
    const resource = RESOURCES.find((r) => r.uri === uri);
    if (!resource) throw new Error(`Unknown resource: ${uri}`);
    const value = await resource.read(createInternalApi());
    return { contents: [{ uri, mimeType: resource.mimeType, text: asText(value) }] };
}

async function getPrompt(name, args = {}) {
    const prompt = PROMPTS.find((p) => p.name === name);
    if (!prompt) throw new Error(`Unknown prompt: ${name}`);
    for (const arg of prompt.arguments) {
        if (arg.required && !args[arg.name]) throw new Error(`Missing argument: ${arg.name}`);
    }
    return prompt.build(args, createInternalApi());
}

const SERVER_INFO = {
    name: 'prajwal-website-mcp',
    version: '2.1.0',
};

const INSTRUCTIONS = 'Personal website and dashboard: notes, tasks and sub-tasks, reminders, budget, networking contacts, and the public website\'s content. Dates are YYYY-MM-DD. Changes are saved immediately and appear on the website.';

module.exports = {
    SERVER_INFO,
    INSTRUCTIONS,
    toolDefinitions,
    resourceDefinitions,
    promptDefinitions,
    callTool,
    readResource,
    getPrompt,
};
