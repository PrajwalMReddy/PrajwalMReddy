/**
 * Everything the MCP servers offer: tools, resources and prompts.
 * Shared by the remote server (lib/api-handlers/mcp.js, at /api/mcp) and the local stdio
 * server (mcp/server.mjs), so both always match.
 *
 * Every tool works through the site's own API (lib/internalApi.js), so data written here is
 * checked and stored exactly as if it had been entered on the website.
 */

const { createInternalApi, ApiError } = require('../internalApi');

const CMS_TYPES = ['home', 'about', 'projects', 'experiences', 'blog', 'quotes', 'research', 'photography', 'konami'];
const INCOME_TYPES = ['income', 'repayment', 'injection'];
const INTERACTION_TYPES = ['meeting', 'call', 'email', 'coffee', 'message', 'event', 'other'];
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
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
    content: n.content,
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
        description: 'Get the full text of one note by id, or by title.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                title: { type: 'string', description: 'Note title (exact match preferred, otherwise the first title containing it)' },
            },
        },
        async run(args, api) {
            return noteFull(await findNote(api, args));
        },
    },
    {
        name: 'create_note',
        description: 'Create a note. The body is Markdown.',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'Note title' },
                content: { type: 'string', description: 'Body in Markdown' },
                folder: { type: 'string', description: 'Folder path, e.g. "Work/Ideas" (optional)' },
                pinned: { type: 'boolean', description: 'Pin the note' },
            },
            required: ['title'],
        },
        async run(args, api) {
            const note = await api.post('/api/notes', pick(args, ['title', 'content', 'folder', 'pinned']));
            return { created: noteFull(note) };
        },
    },
    {
        name: 'update_note',
        description: 'Change a note: title, body, folder, pinned or archived. A new body replaces the whole note body (rich blocks such as tables become plain Markdown text), so send the complete text.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'Note id' },
                title: { type: 'string' },
                content: { type: 'string', description: 'Complete new body in Markdown' },
                folder: { type: 'string' },
                pinned: { type: 'boolean' },
                archived: { type: 'boolean' },
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['title', 'content', 'folder', 'pinned', 'archived']);
            if (body.content !== undefined) body.blocks = null; // the editor rebuilds its blocks from the body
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
            },
            required: ['title'],
        },
        async run(args, api) {
            const todo = await api.post('/api/todos', pick(args, [
                'title', 'description', 'link', 'priority', 'dueDate', 'scheduledAt', 'estimatedTime', 'tags', 'recurrence', 'recurrenceDays',
            ]));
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
            },
            required: ['id'],
        },
        async run(args, api) {
            const body = pick(args, ['completed', 'title', 'description', 'link', 'priority', 'dueDate', 'scheduledAt', 'estimatedTime', 'tags']);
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
                expenses: matches.slice(0, limitOf(args.limit, 20, 500)).map((e) => ({
                    id: e.id, serialNumber: e.serialNumber, date: dateKey(e.date), item: e.item, category: e.category, cost: e.cost,
                })),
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
                income: matches.slice(0, limitOf(args.limit, 20, 500)).map((i) => ({
                    id: i.id, no: i.no, date: dateKey(i.date), item: i.item, value: i.value, type: i.type,
                })),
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

    // ----- Website content -----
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
        name: 'update_cms_content',
        description: 'Replace one section of the public website\'s content. This publishes immediately: read it with get_cms_content first, change only what is needed, and send the whole section back in the same shape. Text fields usually have both en and kn versions.',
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
        description: 'A short briefing for today: tasks due or scheduled, follow-ups, and pinned notes',
        arguments: [],
        async build(args, api) {
            const now = today();
            const [todos, contacts, notes] = await Promise.all([activeTodos(api), followUps(api), api.get('/api/notes')]);
            const dueNow = todos.filter((t) => (t.dueDate && t.dueDate <= now) || (t.scheduledAt && t.scheduledAt <= now));
            const pinned = notes.filter((n) => n.pinned && !n.archived);
            const data = {
                date: now,
                tasksDueOrScheduled: dueNow.map(todoShape),
                otherOpenTasks: todos.length - dueNow.length,
                followUpsDue: contacts.filter((c) => c.nextFollowUpAt <= now),
                pinnedNotes: pinned.map((n) => ({ title: n.title, snippet: snippet(n.content, 160) })),
            };
            return {
                description: 'Daily briefing',
                messages: [{
                    role: 'user',
                    content: {
                        type: 'text',
                        text: `Give me a short briefing for today: what is due or planned, who I should follow up with, and anything from my pinned notes worth keeping in mind. Overdue items first.\n\n${JSON.stringify(data, null, 2)}`,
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

// Never throws: errors come back as an MCP tool error the model can read and act on
async function callTool(name, args = {}) {
    const tool = TOOLS.find((t) => t.name === name);
    if (!tool) return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
    try {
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
    version: '2.0.0',
};

const INSTRUCTIONS = 'Personal website and dashboard: notes, tasks, budget, networking contacts, and the public website\'s content. Dates are YYYY-MM-DD. Changes are saved immediately and appear on the website.';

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
