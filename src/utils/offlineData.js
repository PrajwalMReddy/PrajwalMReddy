/**
 * What the admin's saved data looks like and how one change alters it, so that the desktop app can
 * show changes that are not uploaded yet (offline.js). Shapes follow the API handlers.
 */
import { cleanUrl } from '../../lib/webAddress.js';
import { toTags } from './tags.js';

const day = (value) => (value ? String(value).slice(0, 10) : null);
const isoDate = (value) => (Number.isNaN(Date.parse(value)) ? value : new Date(value).toISOString());
const byDate = (a, b) => String(b.date).localeCompare(String(a.date));
const highest = (items, key) => items.reduce((max, item) => Math.max(max, Number(item[key]) || 0), 0);

/**
 * One entry per list. fields: every field a new item has, with its default. clean: how the server
 * writes some of them. added: more for a new item. sort: the order the server sends.
 */
export const LISTS = {
    '/api/todos': {
        fields: {
            title: '', completed: false, completedAt: null, dueDate: null, priority: 'medium', serialNumber: 1, order: 1,
            description: '', link: '', subtasks: [], estimatedTime: null, recurrence: 'none', recurrenceDays: [],
            recurrenceUntil: null, scheduledAt: null, tags: [], recurrenceSeriesId: null, seriesTitle: null,
            isRecurringMaster: false, personId: null, personName: null,
        },
        clean: { dueDate: day, scheduledAt: day, recurrenceUntil: day },
        added: (items) => ({ order: highest(items, 'order') + 1, serialNumber: highest(items, 'order') + 1 }),
        changed: ({ completed }, at) => (completed === undefined ? {} : { completedAt: completed ? at : null }),
        refresh: ['/api/todos', '/api/networking/people'],
    },
    '/api/notes': {
        fields: {
            title: '', content: '', blocks: null, folder: '', archived: false, pinned: false, linkedNote: '', canvasRows: 20, definitions: '',
        },
        clean: { title: (text) => String(text).trim() },
        sort: (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)),
        // Pinning and archiving are not edits
        keepsTime: (body) => Object.keys(body).every((key) => key === 'pinned' || key === 'archived'),
        // Two versions of these can't be combined, so both are kept
        writing: ['blocks', 'content', 'definitions'],
    },
    '/api/reminders': {
        fields: { title: '', repeat: 'none', date: '', leadDays: 3, note: '' },
        sort: (a, b) => a.title.localeCompare(b.title),
    },
    '/api/budget/expenses': {
        fields: { serialNumber: 1, date: '', item: '', category: '', cost: 0 },
        clean: { date: isoDate, cost: Number },
        added: (items) => ({ serialNumber: highest(items, 'serialNumber') + 1 }),
        sort: byDate,
        untimed: true,
        refresh: ['/api/budget/expenses', '/api/budget/stats'],
    },
    '/api/budget/income': {
        fields: { no: 1, date: '', item: '', value: 0, type: 'repayment' },
        clean: { date: isoDate, value: Number },
        added: (items) => ({ no: highest(items, 'no') + 1 }),
        sort: byDate,
        untimed: true,
        refresh: ['/api/budget/income', '/api/budget/stats'],
    },
    '/api/budget/planner': {
        fields: { ayanaNumber: 1, monthlyItems: [], ayanaBudgeted: 0, monthlyBudgeted: {} },
        sort: (a, b) => b.ayanaNumber - a.ayanaNumber,
        untimed: true,
    },
    '/api/networking/people': {
        fields: {
            name: '', avatar: '', role: '', company: '', email: '', phone: '', location: '', website: '', linkedin: '',
            howMet: '', whereMet: '', mutualConnections: '', category: '', tags: [], notes: '', nextFollowUpAt: null,
            followUpDueDate: null, followUpScheduledDate: null, followUpStatus: 'none', followUpNotes: '', syncTodo: false,
            todoId: null, lastInteractionAt: null,
        },
        read: (payload) => payload?.people || [],
        write: (payload, people) => ({ ...payload, people }),
        // The server decides on the linked task from these together
        always: ['followUpNotes', 'syncTodo', 'followUpDueDate', 'followUpScheduledDate', 'nextFollowUpAt', 'followUpStatus'],
        itemOf: (answer) => answer.person || answer,
        refresh: ['/api/networking/people', '/api/todos'],
    },
    '/api/networking/interactions': {
        fields: { personId: '', date: '', type: 'meeting', summary: '', notes: '', followUpNotes: '' },
        sort: byDate,
        refresh: ['/api/networking/people'],
    },
    '/api/library': {
        fields: {
            name: '', url: '', source: 'link', type: 'website', site: '', description: '', image: '', embed: null, read: false, page: 1, tags: [], folder: '',
        },
        clean: { tags: toTags },
    },
    // Recordings: only ones waiting to be uploaded are kept here
    '/api/notes/media': { fields: { noteId: '', mime: '', data: '', duration: 0 }, noList: true },
    // A list of plain keys
    '/api/notifications/read': {
        apply: (keys, { body }) => [...keys.filter((key) => key !== body.key), ...(body.read === false ? [] : [body.key])],
    },
};

export const itemsOf = (list, payload) => (LISTS[list].read ? LISTS[list].read(payload) : payload || []);
export const withItems = (list, payload, items) => (LISTS[list].write ? LISTS[list].write(payload, items) : items);

/** The fields of a change, as the server would write them. */
const cleaned = (list, body) => {
    const { fields, clean = {} } = LISTS[list];
    return Object.fromEntries(Object.keys(fields)
        .filter((key) => body[key] !== undefined)
        .map((key) => [key, clean[key] ? clean[key](body[key]) : body[key]]));
};

const timed = (list, times) => (LISTS[list].untimed ? {} : times);

export function createItem(list, { id, body, at }, items = []) {
    const item = {
        ...LISTS[list].fields, ...LISTS[list].added?.(items), ...cleaned(list, body), id, ...timed(list, { createdAt: at, updatedAt: at }),
    };
    if (list === '/api/library') {
        const { hostname, pathname } = new URL(item.url);
        item.site = item.site || hostname.replace(/^www\./, '');
        item.name = item.name || `${item.site}${pathname === '/' ? '' : pathname}`;
    }
    return item;
}

export function changeItem(list, item, { body, at }) {
    const keepsTime = LISTS[list].keepsTime?.(body);
    return { ...item, ...cleaned(list, body), ...LISTS[list].changed?.(body, at), ...(keepsTime ? {} : timed(list, { updatedAt: at })) };
}

/** A list with changes made to it: ops are { list, method, id, body, at }, oldest first. */
export function applyOps(list, items, ops) {
    const { apply, sort } = LISTS[list];
    const own = ops.filter((op) => op.list === list);
    let result = items;
    own.forEach((op) => {
        if (apply) result = apply(result, op);
        else if (op.method === 'DELETE') result = result.filter(({ id }) => id !== op.id);
        else if (op.method === 'PUT') result = result.map((item) => (item.id === op.id ? changeItem(list, item, op) : item));
        else if (!result.some(({ id }) => id === op.id)) {
            const item = createItem(list, op, result);
            result = list === '/api/todos' ? [...result, item] : [item, ...result];
        }
    });
    if (list === '/api/networking/people') {
        ops.filter((op) => op.list === '/api/networking/interactions' && op.method === 'POST').forEach(({ body }) => {
            result = result.map((person) => (person.id === body.personId && String(person.lastInteractionAt || '') < body.date
                ? { ...person, lastInteractionAt: isoDate(body.date) } : person));
        });
    }
    return sort && own.length ? [...result].sort(sort) : result;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Whether an item is a different version from the one a change was made to. */
export const isOtherVersion = (list, a, b) => (LISTS[list].untimed
    ? Object.keys(LISTS[list].fields).some((key) => key !== 'no' && key !== 'serialNumber' && !same(a[key], b[key]))
    : a.updatedAt !== b.updatedAt);

/** Only what a change really changed, so that it leaves alone what was changed elsewhere. */
export function ownChanges(list, base, body) {
    const next = cleaned(list, body);
    const { always = [] } = LISTS[list];
    return Object.fromEntries(Object.entries(body).filter(([key]) => always.includes(key) || !(key in next) || !same(next[key], base[key])));
}

/** Whether a change would replace writing that was also edited elsewhere. */
export function clashes(list, base, theirs, body) {
    const next = cleaned(list, body);
    return (LISTS[list].writing || []).some((key) =>
        key in next && !same(next[key], base[key]) && !same(theirs[key], base[key]) && !same(next[key], theirs[key]));
}

/** An address that is already in the Library, as the server would find it. */
export const savedLink = (items, address) => {
    const url = cleanUrl(address);
    return { url, item: url && items.find((item) => item.url === url) };
};
