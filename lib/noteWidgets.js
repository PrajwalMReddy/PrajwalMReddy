/**
 * Makes note widgets from plain descriptions, for connected AI apps (lib/mcp/catalog.js). The blocks have the same
 * shape as those the editor makes (createBlock in src/components/admin/notes/noteUtils.js); keep the two in step.
 * Voice memos and sketches are left out: they are recorded and drawn in the editor.
 */
const COLORS = ['red', 'amber', 'green', 'blue', 'violet'];
const STATUSES = ['Not started', 'In progress', 'Blocked', 'Done'];
const MILESTONE_STATUSES = { 'not started': 'pending', 'in progress': 'in-progress', done: 'completed' };
const CALLOUTS = ['info', 'tip', 'warning', 'danger', 'idea'];
const LANGUAGES = ['plain', 'javascript', 'python', 'java', 'cpp'];
const CHARTS = ['bar', 'hbar', 'line', 'area', 'pie'];
const COLUMNS = 12;
const MIN_ROWS = 20;
const MAX_ROWS = 300;
const MAX_WIDGETS = 40; // in one call
const MAX_TEXT = 20000;
const MAX_HEIGHT = 20;
const LINE_LENGTH = 90; // characters on a line of a widget as wide as the note
const DEFAULT_SPAN = 6;
const DEFAULT_HEIGHT = 4;

let lastId = 0;
const newId = (prefix) => `${prefix}-${Date.now()}-${(lastId = (lastId + 1) % 1e6).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/* ---------- reading the fields ---------- */

const text = (value, name) => {
    if (!['string', 'number'].includes(typeof value)) throw new Error(`${name} must be text`);
    if (String(value).length > MAX_TEXT) throw new Error(`${name} is too long`);
    return String(value);
};
const line = (value, name) => text(value, name).replace(/\s+/g, ' ').trim();
const number = (value, name, min = -Infinity, max = Infinity) => {
    const n = typeof value === 'string' && value.trim() ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) {
        throw new Error(`${name} must be a number${Number.isFinite(min) ? ` from ${min} to ${max}` : ''}`);
    }
    return n;
};
const bool = (value, name) => {
    if (typeof value !== 'boolean') throw new Error(`${name} must be true or false`);
    return value;
};
const oneOf = (value, name, options) => {
    const found = options.find((option) => option.toLowerCase() === String(value).toLowerCase());
    if (!found) throw new Error(`${name} must be one of: ${options.join(', ')}`);
    return found;
};
const list = (value, name, read, { min = 1, max = 200 } = {}) => {
    if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(`${name} must be a list of ${min} to ${max}`);
    return value.map((item, i) => read(item, `${name}[${i}]`));
};
const object = (value, name) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${name} must be an object`);
    return value;
};
const date = (value, name) => {
    const day = String(value);
    const at = new Date(`${day}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== day) throw new Error(`${name} must be a date like 2026-12-31`);
    return day;
};
const dateTime = (value, name) => {
    const [day, time = '00:00'] = String(value).split('T');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error(`${name} must be a date and time like 2026-12-31T18:30`);
    return `${date(day, name)}T${time}`;
};
const webAddress = (value, name) => {
    const url = line(value, name);
    const full = /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`;
    if (!/^(https?:\/\/[^\s/]+|mailto:\S+|tel:\S+)/i.test(full)) throw new Error(`${name} must be a web address`);
    return full;
};
const zone = (value, name) => {
    try {
        return new Intl.DateTimeFormat('en', { timeZone: String(value) }) && String(value);
    } catch {
        throw new Error(`${name} must be a time zone like Asia/Kolkata`);
    }
};
// Callouts, quotes and table cells are read as HTML when they hold a tag, so a literal one is escaped
const rich = (value, name) => {
    const plain = text(value, name);
    return /<[a-z][^>]*>/i.test(plain) ? `<span>${plain.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</span>` : plain;
};
const pickOf = (from, names) => Object.fromEntries(names.map((name) => [name, from[name]]));
const maybe = (value, read, fallback) => (value === undefined || value === null ? fallback : read(value));
// Chart values and labels are kept in one line, separated by commas
const chartLabel = (value, name) => line(text(value, name).replace(/,/g, ' '), name);

const linesOf = (value, span) => String(value).split('\n').reduce((sum, row) => sum + Math.max(1, Math.ceil(row.length / ((LINE_LENGTH * span) / COLUMNS))), 0);
const titled = (title, body) => [title && `**${title}**`, body].filter(Boolean).join('\n');

/* ---------- the widgets ---------- */

// span and height: the size a widget gets in the editor. fields: what it takes besides title, color and width.
// make(w) → { block, markdown, height }: its own stored fields, the text search and AI apps read, and the rows it needs.
const WIDGETS = {
    text: {
        span: 12, height: 3, fields: ['text'], required: ['text'], untitled: true,
        make: (w, { span }) => {
            const body = text(w.text, 'text');
            return { block: { text: body }, markdown: body, height: Math.ceil(linesOf(body, span) * 0.7) + 1 };
        },
    },
    heading: {
        span: 12, height: 2, fields: ['text'], required: ['text'], untitled: true,
        make: (w) => ({ block: { text: line(w.text, 'text') }, markdown: `# ${line(w.text, 'text')}` }),
    },
    todo: {
        span: 4, height: 4, fields: ['items'], required: ['items'],
        make: (w) => {
            const todos = list(w.items, 'items', (item, name) => (typeof item === 'object'
                ? { id: newId('todo'), text: line(object(item, name).text, `${name}.text`), checked: maybe(item.done, (v) => bool(v, `${name}.done`), false) }
                : { id: newId('todo'), text: line(item, name), checked: false }));
            return { block: { todos }, markdown: todos.map((one) => `- [${one.checked ? 'x' : ' '}] ${one.text}`).join('\n'), height: todos.length + 2 };
        },
    },
    list: {
        span: 4, height: 4, fields: ['items', 'numbered'], required: ['items'],
        make: (w) => {
            const items = list(w.items, 'items', line);
            const numbered = maybe(w.numbered, (v) => bool(v, 'numbered'), false);
            return {
                block: { text: items.join('\n'), listStyle: numbered ? 'numbered' : 'bulleted' },
                markdown: items.map((item, i) => `${numbered ? `${i + 1}.` : '-'} ${item}`).join('\n'),
                height: items.length + 2,
            };
        },
    },
    callout: {
        span: 6, height: 3, fields: ['text', 'kind'], required: ['text'], plain: true,
        make: (w, { span, title }) => {
            const kind = maybe(w.kind, (v) => oneOf(v, 'kind', CALLOUTS), 'info');
            const body = text(w.text, 'text');
            return {
                block: { text: rich(body, 'text'), calloutType: kind },
                markdown: [`> [!${kind.toUpperCase()}]${title ? ` ${title}` : ''}`, ...body.split('\n').map((row) => `> ${row}`)].join('\n'),
                height: linesOf(body, span) + 2,
                hasTitle: true,
            };
        },
    },
    quote: {
        span: 4, height: 3, fields: ['text', 'author'], required: ['text'], untitled: true,
        make: (w, { span }) => {
            const body = text(w.text, 'text');
            const author = maybe(w.author, (v) => line(v, 'author'), '');
            return {
                block: { text: rich(body, 'text'), author },
                markdown: [...body.split('\n').map((row) => `> ${row}`), ...(author ? ['> ', `> — *${author}*`] : [])].join('\n'),
                height: linesOf(body, span) + 2,
            };
        },
    },
    code: {
        span: 6, height: 5, fields: ['code', 'language'], required: ['code'],
        make: (w) => {
            const code = text(w.code, 'code');
            const language = maybe(w.language, (v) => oneOf(v, 'language', LANGUAGES), 'plain');
            return { block: { text: code, language }, markdown: `\`\`\`${language === 'plain' ? '' : language}\n${code}\n\`\`\``, height: Math.ceil(code.split('\n').length * 0.7) + 2 };
        },
    },
    table: {
        span: 6, height: 4, fields: ['columns', 'rows'], required: ['columns', 'rows'],
        make: (w) => {
            const cell = (value, name) => (value === null ? '' : rich(value, name));
            const columns = list(w.columns, 'columns', cell, { max: 8 });
            const rows = list(w.rows, 'rows', (row, name) => {
                const cells = list(row, name, cell, { max: columns.length });
                return [...cells, ...Array(columns.length - cells.length).fill('')];
            }, { max: 39 });
            const plain = (value) => value.replace(/<[^>]*>/g, ' ').replace(/\n+/g, ' ').replace(/\|/g, '\\|').trim() || ' ';
            const shown = (cells) => `| ${cells.map(plain).join(' | ')} |`;
            return { block: { rows: [columns, ...rows] }, markdown: [shown(columns), `| ${columns.map(() => '---').join(' | ')} |`, ...rows.map(shown)].join('\n'), height: rows.length + 3 };
        },
    },
    link: {
        span: 4, height: 2, fields: ['url'], required: ['url'],
        make: (w, { title }) => {
            const url = webAddress(w.url, 'url');
            return { block: { url }, markdown: `[${title || url}](${url})`, hasTitle: true };
        },
    },
    image: {
        span: 6, height: 6, fields: ['url', 'alt'], required: ['url'],
        make: (w, { title }) => {
            const url = String(w.url).startsWith('/') && !String(w.url).startsWith('//') ? line(w.url, 'url') : webAddress(w.url, 'url');
            const alt = maybe(w.alt, (v) => line(v, 'alt'), '');
            return { block: { url, alt }, markdown: `![${alt || title || 'Image'}](${url})` };
        },
    },
    note_link: {
        span: 4, height: 2, fields: ['noteId'], required: ['noteId'],
        make: (w, { title }) => {
            const id = String(w.noteId);
            if (!/^[a-f0-9]{24}$/i.test(id)) throw new Error('noteId must be the id of a note');
            return { block: { linkedNote: id }, markdown: `[${title || 'Note'}](note:${id})`, hasTitle: true };
        },
    },
    progress: {
        span: 4, height: 2, fields: ['value'], required: ['value'],
        make: (w) => {
            const value = number(w.value, 'value', 0, 100);
            return { block: { value }, markdown: `${value}%` };
        },
    },
    counter: {
        span: 4, height: 4, fields: ['value', 'step'],
        make: (w) => {
            const counterValue = maybe(w.value, (v) => number(v, 'value'), 0);
            return { block: { counterValue, counterStep: maybe(w.step, (v) => number(v, 'step', 0.001, 1e9), 1) }, markdown: String(counterValue) };
        },
    },
    picker: {
        span: 4, height: 5, fields: ['options'], required: ['options'],
        make: (w) => {
            const options = list(w.options, 'options', line, { min: 2 });
            return { block: { pickerOptions: options.join('\n'), pickerChoice: '' }, markdown: options.map((option) => `- ${option}`).join('\n'), height: Math.ceil(options.length * 0.7) + 3 };
        },
    },
    date: {
        span: 4, height: 2, fields: ['date'], required: ['date'],
        make: (w) => ({ block: { date: date(w.date, 'date') }, markdown: date(w.date, 'date') }),
    },
    countdown: {
        span: 4, height: 3, fields: ['dateTime'], required: ['dateTime'],
        make: (w) => ({ block: { dateTime: dateTime(w.dateTime, 'dateTime') }, markdown: dateTime(w.dateTime, 'dateTime') }),
    },
    status: {
        span: 4, height: 2, fields: ['status'],
        make: (w) => {
            const status = maybe(w.status, (v) => oneOf(v, 'status', STATUSES), 'In progress');
            return { block: { status }, markdown: status };
        },
    },
    rating: {
        span: 4, height: 2, fields: ['value'], required: ['value'],
        make: (w) => {
            const rating = Math.round(number(w.value, 'value', 0, 5));
            return { block: { rating }, markdown: '★'.repeat(rating) + '☆'.repeat(5 - rating) };
        },
    },
    flashcards: {
        span: 4, height: 5, fields: ['cards'], required: ['cards'],
        make: (w) => {
            const cards = list(w.cards, 'cards', (card, name) => ({ front: text(object(card, name).front, `${name}.front`), back: text(card.back, `${name}.back`) }));
            return { block: { cards, cardIndex: 0 }, markdown: cards.map((card, i) => `${i + 1}. **Q:** ${card.front}\n   **A:** ||${card.back}||`).join('\n') };
        },
    },
    chart: {
        span: 6, height: 9, fields: ['values', 'labels', 'style', 'target', 'xAxis', 'yAxis'], required: ['values'],
        make: (w) => {
            const values = list(w.values, 'values', (v, name) => number(v, name), { max: 24 });
            const labels = maybe(w.labels, (v) => list(v, 'labels', chartLabel, { max: values.length }), []);
            return {
                block: {
                    chartValues: values.join(', '),
                    chartLabels: labels.join(', '),
                    chartStyle: maybe(w.style, (v) => oneOf(v, 'style', CHARTS), 'bar'),
                    chartXAxis: maybe(w.xAxis, (v) => line(v, 'xAxis'), ''),
                    chartYAxis: maybe(w.yAxis, (v) => line(v, 'yAxis'), ''),
                    ...(w.target === undefined || w.target === null ? {} : { chartTarget: String(number(w.target, 'target')) }),
                },
                markdown: values.map((value, i) => `- ${labels[i] ? `${labels[i]}: ` : ''}${value}`).join('\n'),
            };
        },
    },
    equation: {
        span: 4, height: 3, fields: ['latex'], required: ['latex'],
        make: (w) => ({ block: { text: text(w.latex, 'latex') }, markdown: `$$\n${text(w.latex, 'latex')}\n$$` }),
    },
    divider: { span: 12, height: 1, fields: [], untitled: true, plain: true, make: () => ({ block: {}, markdown: '---' }) },
    habit: {
        span: 6, height: 6, fields: ['doneDays'], required: ['title'],
        make: (w) => {
            const days = maybe(w.doneDays, (v) => list(v, 'doneDays', date, { min: 0, max: 400 }), []);
            return {
                block: { habitMonth: new Date().toISOString().slice(0, 7), habitDays: Object.fromEntries(days.map((day) => [day, { done: true }])) },
                markdown: days.map((day) => `- ${day}`).join('\n'),
            };
        },
    },
    time_log: { span: 4, height: 2, fields: [], required: ['title'], make: () => ({ block: { timeLog: { startedAt: null, sessions: [] } }, markdown: '' }) },
    toggle: {
        span: 4, height: 2, fields: ['on', 'onLabel', 'offLabel'],
        make: (w) => {
            const toggleOn = maybe(w.on, (v) => bool(v, 'on'), false);
            const toggleOnLabel = maybe(w.onLabel, (v) => line(v, 'onLabel'), '');
            const toggleOffLabel = maybe(w.offLabel, (v) => line(v, 'offLabel'), '');
            return { block: { toggleOn, toggleOnLabel, toggleOffLabel }, markdown: toggleOn ? toggleOnLabel || 'On' : toggleOffLabel || 'Off' };
        },
    },
    timeline: {
        span: 12, height: 5, fields: ['milestones'], required: ['milestones'],
        make: (w) => {
            const timelineEvents = list(w.milestones, 'milestones', (one, name) => ({
                id: newId('m'),
                title: line(object(one, name).title, `${name}.title`),
                date: maybe(one.date, (v) => date(v, `${name}.date`), ''),
                desc: maybe(one.description, (v) => line(v, `${name}.description`), ''),
                status: maybe(one.status, (v) => MILESTONE_STATUSES[oneOf(v, `${name}.status`, ['Not started', 'In progress', 'Done']).toLowerCase()], 'pending'),
            }), { max: 40 });
            return {
                block: { timelineEvents },
                markdown: timelineEvents.map((one) => `- **${one.date ? `${one.date}: ` : ''}${one.title}**${one.desc ? ` — ${one.desc}` : ''}`).join('\n'),
            };
        },
    },
    world_clock: {
        span: 4, height: 5, fields: ['clocks', 'hours24'], required: ['clocks'],
        make: (w) => {
            const clocks = list(w.clocks, 'clocks', (one, name) => ({
                id: newId('clock'), zone: zone(object(one, name).zone, `${name}.zone`), label: maybe(one.label, (v) => line(v, `${name}.label`), ''),
            }), { max: 12 });
            return {
                block: { clocks, clockFormat: maybe(w.hours24, (v) => bool(v, 'hours24'), false) ? '24' : '12' },
                markdown: clocks.map((one) => `- ${one.label ? `${one.label} (${one.zone})` : one.zone}`).join('\n'),
                height: clocks.length + 4,
            };
        },
    },
    map: {
        span: 6, height: 9, fields: ['pins'], required: ['pins'],
        make: (w) => {
            const pins = list(w.pins, 'pins', (pin, name) => ({
                id: newId('pin'),
                label: maybe(object(pin, name).label, (v) => line(v, `${name}.label`), ''),
                lat: number(pin.latitude, `${name}.latitude`, -85, 85),
                lng: number(pin.longitude, `${name}.longitude`, -180, 180),
            }));
            return { block: { pins }, markdown: pins.map((pin, i) => `- ${pin.label || `Pin ${i + 1}`} (${pin.lat}, ${pin.lng})`).join('\n') };
        },
    },
};

const WIDGET_TYPES = Object.keys(WIDGETS);

/** One widget as the editor stores it, without a place: { block, markdown }. */
function makeWidget(input, index) {
    try {
        const w = object(input, 'The widget');
        const kind = Object.hasOwn(WIDGETS, w.type) ? WIDGETS[w.type] : null;
        if (!kind) throw new Error(`type must be one of: ${WIDGET_TYPES.join(', ')}`);
        const allowed = ['type', 'width', ...(kind.untitled ? [] : ['title']), ...(kind.plain ? [] : ['color']), ...kind.fields];
        const unknown = Object.keys(w).filter((key) => w[key] !== undefined && !allowed.includes(key));
        if (unknown.length) throw new Error(`${w.type} has no ${unknown.join(', ')}; it takes ${allowed.slice(1).join(', ')}`);
        const missing = (kind.required || []).filter((key) => w[key] === undefined || w[key] === null || w[key] === '');
        if (missing.length) throw new Error(`${w.type} needs ${missing.join(', ')}`);

        const span = maybe(w.width, (v) => Math.round(number(v, 'width', 2, COLUMNS)), kind.span);
        const title = maybe(w.title, (v) => line(v, 'title'), '');
        const { block, markdown, height = 0, hasTitle } = kind.make(w, { span, title });
        return {
            block: {
                id: newId(w.type),
                type: w.type,
                text: '',
                label: title,
                ...(w.color === undefined || w.color === null ? {} : { color: oneOf(w.color, 'color', COLORS) }),
                ...block,
                span,
                height: Math.min(MAX_HEIGHT, Math.max(kind.height, height)),
            },
            markdown: hasTitle ? markdown : titled(title, markdown),
        };
    } catch (error) {
        throw new Error(`Widget ${index + 1}: ${error.message}`);
    }
}

/* ---------- placing them ---------- */

const areaOf = (block) => ({
    col: Number(block?.position?.col) || 1,
    row: Number(block?.position?.row) || 1,
    width: Math.min(COLUMNS, Math.max(1, Number(block?.span) || DEFAULT_SPAN)),
    height: Number(block?.height) || WIDGETS[block?.type]?.height || DEFAULT_HEIGHT,
});
const overlap = (a, b) => a.col < b.col + b.width && a.col + a.width > b.col && a.row < b.row + b.height && a.row + a.height > b.row;
const lastRowOf = (blocks) => blocks.map(areaOf).reduce((last, { row, height }) => Math.max(last, row + height - 1), 0);

/** Puts new widgets below what is there, in order, side by side where they fit. */
function placeBelow(blocks, added) {
    const placed = [...blocks];
    const areas = [];
    let from = lastRowOf(blocks) + 1;
    added.forEach((block) => {
        const size = areaOf(block);
        for (let row = from; row + size.height - 1 <= MAX_ROWS; row += 1) {
            for (let col = 1; col <= COLUMNS + 1 - size.width; col += 1) {
                const area = { ...size, col, row };
                if (areas.some((other) => overlap(area, other))) continue;
                areas.push(area);
                placed.push({ ...block, position: { col, row } });
                from = row; // never above the one before it, so they read in order
                return;
            }
        }
        throw new Error('The note has no room left for these widgets');
    });
    return placed;
}

/** The note's body as widgets: one that is only text becomes one text widget. Older widgets may have no place. */
const placedBlocks = ({ blocks, content }) => {
    if (Array.isArray(blocks)) {
        return blocks.map((block, i) => (block.position ? block : { ...block, position: { col: ((6 * i) % 12) + 1, row: 6 * Math.floor((6 * i) / 12) + 1 } }));
    }
    return String(content || '').trim() ? placeBelow([], [makeWidget({ type: 'text', text: content }, 0).block]) : [];
};

/** What to save for a note ({ blocks, content, canvasRows }) with these widgets added at its end, and the new blocks. */
function addWidgets(note, widgets) {
    if (!Array.isArray(widgets) || !widgets.length || widgets.length > MAX_WIDGETS) throw new Error(`widgets must be a list of 1 to ${MAX_WIDGETS}`);
    const made = widgets.map(makeWidget);
    const blocks = placeBelow(placedBlocks(note), made.map(({ block }) => block));
    return {
        added: made.map(({ block }) => block),
        changes: {
            blocks,
            // The editor writes this anew when the note is next changed there
            content: [String(note.content || '').trim(), ...made.map(({ markdown }) => markdown)].filter(Boolean).join('\n\n'),
            canvasRows: Math.min(MAX_ROWS, Math.max(MIN_ROWS, Number(note.canvasRows) || 0, lastRowOf(blocks))),
        },
    };
}

/* ---------- reading, changing and removing them ---------- */

// The text of a field styled in the editor, which is HTML; it is plain text until then
const isHtml = (value) => /<[a-z][^>]*>/i.test(value);
const plainText = (value) => (isHtml(String(value ?? ''))
    ? value
        .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|ul|ol|tr)>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : String(value ?? ''));
// Text widgets are Markdown until they are styled, so theirs keeps its formatting as Markdown
const markdownText = (value) => (isHtml(String(value ?? ''))
    ? plainText(value
        .replace(/<(b|strong)\b[^>]*>(.*?)<\/\1>/gis, '**$2**')
        .replace(/<(i|em)\b[^>]*>(.*?)<\/\1>/gis, '*$2*')
        .replace(/<a\b[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gis, '[$2]($1)')
        .replace(/<h([1-6])\b[^>]*>/gi, (_, level) => `\n${'#'.repeat(level)} `)
        .replace(/<li\b[^>]*>/gi, '\n- ')
        .concat('<br>'))
    : String(value ?? ''));
const splitLines = (value) => String(value || '').split('\n').map((row) => row.trim()).filter(Boolean);
const splitCommas = (value) => String(value ?? '').split(',').map((item) => item.trim());
const listOf = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
const cells = (row) => listOf([row])[0]?.map(plainText) || [];
const titleOf = (names, value) => Object.keys(names).find((name) => names[name] === value) || 'not started';

// What each field is stored as: [stored field, how to read it, the FireScript links that can fill it]
const TEXT = { text: ['text', (b) => plainText(b.text), ['text']] };
const FIELDS = {
    text: { text: ['text', (b) => markdownText(b.text), ['text']] },
    heading: { text: ['text', (b) => plainText(b.text || b.label), ['text']] },
    todo: {
        items: ['todos', (b) => (listOf(b.todos).length
            ? b.todos.map((one) => ({ text: String(one.text || ''), done: Boolean(one.checked) }))
            : splitLines(b.text).map((row) => ({ text: row.replace(/^-?\s*(\[[ xX]\])?\s*/, ''), done: Boolean(b.checked) || /^-?\s*\[[xX]\]/.test(row) }))).filter((one) => one.text), ['items']],
    },
    list: { items: ['text', (b) => splitLines(b.text), ['items']], numbered: ['listStyle', (b) => b.listStyle === 'numbered'] },
    callout: { ...TEXT, kind: ['calloutType', (b) => b.calloutType || 'info', ['kind']] },
    quote: { ...TEXT, author: ['author', (b) => b.author || '', ['author']] },
    code: { code: ['text', (b) => b.code || b.text || '', ['text']], language: ['language', (b) => b.language || 'plain', ['language']] },
    table: { columns: ['rows', (b) => cells(listOf(b.rows)[0])], rows: ['rows', (b) => listOf(b.rows).slice(1).map(cells)] },
    link: { url: ['url', (b) => b.url || '', ['url']] },
    image: { url: ['url', (b) => b.url || '', ['url']], alt: ['alt', (b) => b.alt || ''] },
    note_link: { noteId: ['linkedNote', (b) => b.linkedNote || ''] },
    progress: { value: ['value', (b) => Number(b.value) || 0, ['percent']] },
    counter: { value: ['counterValue', (b) => Number(b.counterValue) || 0, ['value']], step: ['counterStep', (b) => Number(b.counterStep) || 1] },
    picker: { options: ['pickerOptions', (b) => splitLines(b.pickerOptions), ['options']] },
    date: { date: ['date', (b) => b.date || '', ['date']] },
    countdown: { dateTime: ['dateTime', (b) => b.dateTime || (b.date ? `${b.date}T23:59` : ''), ['date']] },
    status: { status: ['status', (b) => b.status || 'In progress', ['state']] },
    rating: { value: ['rating', (b) => Number(b.rating) || 0, ['stars']] },
    flashcards: { cards: ['cards', (b) => listOf(b.cards).map(({ front, back }) => ({ front: front || '', back: back || '' })), ['pairs']] },
    chart: {
        values: ['chartValues', (b) => splitCommas(b.chartValues).filter((v) => v !== '' && Number.isFinite(Number(v))).map(Number), ['values']],
        labels: ['chartLabels', (b) => (b.chartLabels ? splitCommas(b.chartLabels) : []), ['labels']],
        style: ['chartStyle', (b) => b.chartStyle || 'bar'],
        target: ['chartTarget', (b) => (String(b.chartTarget ?? '').trim() === '' ? null : Number(b.chartTarget)), ['target']],
        xAxis: ['chartXAxis', (b) => b.chartXAxis || ''],
        yAxis: ['chartYAxis', (b) => b.chartYAxis || ''],
    },
    equation: { latex: ['text', (b) => b.latex || b.text || '', ['text']] },
    habit: { doneDays: ['habitDays', (b) => Object.keys(b.habitDays || {}).filter((day) => b.habitDays[day]?.done).sort(), ['history']] },
    toggle: { on: ['toggleOn', (b) => Boolean(b.toggleOn), ['on']], onLabel: ['toggleOnLabel', (b) => b.toggleOnLabel || ''], offLabel: ['toggleOffLabel', (b) => b.toggleOffLabel || ''] },
    timeline: {
        milestones: ['timelineEvents', (b) => listOf(b.timelineEvents).map((one) => ({
            title: one.title || '', date: one.date || '', description: one.desc || '', status: titleOf(MILESTONE_STATUSES, one.status),
        })), ['milestones']],
    },
    world_clock: { clocks: ['clocks', (b) => listOf(b.clocks).map(({ zone: name, label }) => ({ zone: name, label: label || '' }))], hours24: ['clockFormat', (b) => b.clockFormat === '24'] },
    map: { pins: ['pins', (b) => listOf(b.pins).map(({ label, lat, lng }) => ({ label: label || '', latitude: lat, longitude: lng })), ['pins']] },
};
// The links that fill a widget's title
const TITLE_LINKS = { link: ['text'], image: ['caption'] };

const fieldsOf = (block) => Object.fromEntries(Object.entries(FIELDS[block.type] || {}).map(([name, [, read]]) => [name, read(block)]));

/** A stored widget as the tools describe one, with its id and the formulas that fill it. */
const describeWidget = (block) => ({
    id: block.id,
    type: block.type,
    title: WIDGETS[block.type]?.untitled ? undefined : block.label || undefined,
    color: block.color && block.color !== 'default' ? block.color : undefined,
    width: areaOf(block).width,
    ...fieldsOf(block),
    formulas: Object.keys(block.links || {}).length ? block.links : undefined,
});
const describeWidgets = ({ blocks }) => (Array.isArray(blocks) ? blocks.map(describeWidget) : []);

// What search and AI apps read. A formula is worked out in the editor, so here it is only named.
const markdownOf = (block) => {
    const title = block.label || '';
    const formulas = Object.entries(block.links || {}).map(([name, formula]) => `(${name} = ${formula})`).join('\n');
    if (formulas) return titled(title, formulas);
    if (!FIELDS[block.type] && block.type !== 'divider') return titled(title, plainText(block.text));
    try {
        const { markdown, hasTitle } = WIDGETS[block.type].make(fieldsOf(block), { span: areaOf(block).width, title });
        return hasTitle ? markdown : titled(WIDGETS[block.type].untitled ? '' : title, markdown);
    } catch {
        return title; // not filled in yet
    }
};
const contentOf = (blocks) => [...blocks]
    .sort((a, b) => areaOf(a).row - areaOf(b).row || areaOf(a).col - areaOf(b).col)
    .map(markdownOf).filter(Boolean).join('\n\n');

const saved = (note, blocks) => ({ blocks, content: contentOf(blocks), canvasRows: Math.min(MAX_ROWS, Math.max(MIN_ROWS, Number(note.canvasRows) || 0, lastRowOf(blocks))) });

const findWidget = (note, widgetId) => {
    const found = Array.isArray(note.blocks) && note.blocks.find(({ id }) => id === widgetId);
    if (!found) throw new Error('This note has no widget with that id; get_note lists them');
    return found;
};
// Other widgets whose formulas read this one by its title
const readersOf = (note, block) => (block.label
    ? note.blocks.filter((other) => other.id !== block.id && Object.values(other.links || {}).some((formula) => String(formula).includes(`{${block.label}}`))).map(({ id }) => id)
    : []);

// Keeps what the new value says nothing about: the notes of habit days, the formatting of cells that stay the same
const keepDetails = (block, field, value) => {
    if (field === 'habitDays') {
        const days = Object.entries(block.habitDays || {}).filter(([, day]) => day?.note).map(([key, day]) => [key, { ...day, done: Boolean(value[key]) }]);
        return { ...value, ...Object.fromEntries(days) };
    }
    if (field === 'rows') {
        return value.map((row, r) => row.map((cell, c) => {
            const old = block.rows?.[r]?.[c];
            return old && plainText(old) === plainText(cell) ? old : cell;
        }));
    }
    return value;
};

/** What to save for a note with some fields of one widget changed; the rest of the widget stays as it is. */
function changeWidget(note, widgetId, changes) {
    const old = findWidget(note, widgetId);
    const kind = WIDGETS[old.type];
    const fields = FIELDS[old.type] || {};
    const names = Object.keys(object(changes, 'changes')).filter((name) => changes[name] !== undefined);
    if (!names.length) throw new Error('Nothing to change');
    const allowed = [...(kind?.untitled ? [] : ['title']), ...(kind?.plain ? [] : ['color']), 'width', ...Object.keys(fields)];
    const unknown = names.filter((name) => !allowed.includes(name));
    if (unknown.length) throw new Error(`${old.type} has no ${unknown.join(', ')} to change; it takes ${allowed.join(', ')}`);
    const links = Object.keys(old.links || {});
    names.forEach((name) => {
        const filledBy = { title: TITLE_LINKS[old.type] || [], color: ['color'], columns: links.filter((link) => link !== 'color'), rows: links.filter((link) => link !== 'color') }[name] || fields[name]?.[2] || [];
        if (filledBy.some((link) => links.includes(link))) throw new Error(`${name} is filled by a formula; change it on the website`);
    });

    const next = { ...old };
    if (names.includes('title')) {
        next.label = maybe(changes.title, (v) => line(v, 'title'), '');
        if (!next.label && kind?.required?.includes('title')) throw new Error(`${old.type} needs title`);
    }
    if (names.includes('color')) next.color = maybe(changes.color, (v) => (v === 'default' ? undefined : oneOf(v, 'color', COLORS)), undefined);
    if (names.includes('width')) next.span = Math.round(number(changes.width, 'width', 2, COLUMNS));

    const own = names.filter((name) => fields[name]);
    let wanted = 0;
    if (own.length) {
        const all = { ...fieldsOf(old), ...pickOf(changes, own) };
        const missing = (kind.required || []).filter((name) => fields[name] && (all[name] === undefined || all[name] === null || all[name] === ''));
        if (missing.length) throw new Error(`${old.type} needs ${missing.join(', ')}`);
        const { block, height = 0 } = kind.make(all, { span: areaOf(next).width, title: next.label || '' });
        own.forEach((name) => {
            const [field] = fields[name];
            next[field] = keepDetails(old, field, block[field]);
        });
        // Older notes keep these under other names, which would win over the new value
        if (own.includes('latex')) delete next.latex;
        if (own.includes('code')) delete next.code;
        wanted = Math.min(MAX_HEIGHT, height);
    }

    const before = areaOf(old);
    const width = areaOf(next).width;
    next.position = { row: before.row, col: Math.min(before.col, COLUMNS + 1 - width) };
    const others = note.blocks.filter((block) => block !== old);
    if (width > before.width && others.some((block) => overlap(areaOf(next), areaOf(block)) && !overlap(before, areaOf(block)))) {
        throw new Error('There is no room for that width: another widget is beside it');
    }
    // A widget that needs more rows gets them, and what is below moves down
    const grow = Math.max(0, wanted - before.height);
    const moves = grow > 0 && lastRowOf(note.blocks) + grow <= MAX_ROWS;
    if (moves) next.height = before.height + grow;
    const blocks = note.blocks.map((block) => {
        if (block === old) return next;
        const { row, col } = areaOf(block);
        return moves && row >= before.row + before.height ? { ...block, position: { ...block.position, col, row: row + grow } } : block;
    });
    return { changes: saved(note, blocks), widget: describeWidget(next), readers: next.label === old.label ? [] : readersOf(note, old) };
}

/** What to save for a note without one of its widgets. */
function removeWidget(note, widgetId) {
    const old = findWidget(note, widgetId);
    return { changes: saved(note, note.blocks.filter((block) => block !== old)), widget: describeWidget(old), readers: readersOf(note, old) };
}

const described = (type, description, extra) => ({ type, description, ...extra });
const items = (properties, required) => ({ type: 'array', items: { type: 'object', properties, required } });

/** JSON schema of the widgets a tool takes. */
const WIDGETS_SCHEMA = {
    type: 'array',
    minItems: 1,
    maxItems: MAX_WIDGETS,
    description: `Widgets, in reading order. Fields each type takes (* = needed): ${WIDGET_TYPES.map((type) => {
        const { fields, required = [] } = WIDGETS[type];
        const names = [...new Set([...required, ...fields])].map((name) => `${name}${required.includes(name) ? '*' : ''}`);
        return names.length ? `${type} (${names.join(', ')})` : type;
    }).join('; ')}. All but ${WIDGET_TYPES.filter((type) => WIDGETS[type].untitled).join(', ')} also take title; all but ${WIDGET_TYPES.filter((type) => WIDGETS[type].plain).join(', ')} take color; all take width.`,
    items: {
        type: 'object',
        properties: {
            type: { type: 'string', enum: WIDGET_TYPES },
            title: described('string', 'Shown above the widget; the link text of link and note_link, the caption of image'),
            color: described('string', 'Background colour', { enum: COLORS }),
            width: described('number', 'Columns of the 12 the note is wide (2 to 12). Left out: a fitting width; narrow widgets sit side by side'),
            text: described('string', 'text: Markdown; heading, callout, quote: plain text'),
            items: { type: 'array', description: 'list: texts; todo: texts, or { text, done }', items: {} },
            numbered: described('boolean', 'list: numbered instead of bulleted'),
            kind: described('string', 'callout', { enum: CALLOUTS }),
            author: described('string', 'quote'),
            code: described('string', 'code'),
            language: described('string', 'code', { enum: LANGUAGES }),
            columns: { type: 'array', description: 'table: the headings, at most 8', items: { type: 'string' } },
            rows: { type: 'array', description: 'table: the rows under the headings, at most 39, each a list of cells', items: { type: 'array', items: {} } },
            url: described('string', 'link, image: web address'),
            alt: described('string', 'image: what it shows, for screen readers'),
            noteId: described('string', 'note_link: id of the note'),
            value: described('number', 'progress: 0 to 100; rating: 0 to 5; counter: where it starts'),
            step: described('number', 'counter: how much a press adds (default 1)'),
            options: { type: 'array', description: 'picker: what it picks from at random', items: { type: 'string' } },
            date: described('string', 'date: YYYY-MM-DD'),
            dateTime: described('string', 'countdown: YYYY-MM-DDTHH:MM, in the reader\'s own time'),
            status: described('string', 'status', { enum: STATUSES }),
            cards: { description: 'flashcards', ...items({ front: { type: 'string' }, back: { type: 'string' } }, ['front', 'back']) },
            values: { type: 'array', description: 'chart: at most 24 numbers', items: { type: 'number' } },
            labels: { type: 'array', description: 'chart: a label for each value', items: { type: 'string' } },
            style: described('string', 'chart (hbar is bars lying down)', { enum: CHARTS }),
            target: described('number', 'chart: a line drawn across a bar, line or area chart'),
            xAxis: described('string', 'chart: name of the axis below'),
            yAxis: described('string', 'chart: name of the axis at the side'),
            latex: described('string', 'equation: LaTeX, without $ signs'),
            doneDays: { type: 'array', description: 'habit: days already done, YYYY-MM-DD', items: { type: 'string' } },
            on: described('boolean', 'toggle: whether it is on'),
            onLabel: described('string', 'toggle: name of the on state'),
            offLabel: described('string', 'toggle: name of the off state'),
            milestones: {
                description: 'timeline',
                ...items({ title: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD' }, description: { type: 'string' }, status: { type: 'string', enum: ['Not started', 'In progress', 'Done'] } }, ['title']),
            },
            clocks: { description: 'world_clock', ...items({ zone: { type: 'string', description: 'IANA time zone, e.g. Asia/Kolkata' }, label: { type: 'string' } }, ['zone']) },
            hours24: described('boolean', 'world_clock: 24-hour times'),
            pins: { description: 'map', ...items({ label: { type: 'string' }, latitude: { type: 'number' }, longitude: { type: 'number' } }, ['latitude', 'longitude']) },
        },
        required: ['type'],
    },
};

const { type: _type, ...CHANGEABLE } = WIDGETS_SCHEMA.items.properties;
/** JSON schema of the changes to one widget. */
const CHANGES_SCHEMA = {
    type: 'object',
    description: 'Only the fields to change, as in get_note and add_note_widgets; a list replaces the whole list. null clears a title, colour or other optional field.',
    properties: CHANGEABLE,
};

module.exports = { WIDGETS_SCHEMA, CHANGES_SCHEMA, WIDGET_TYPES, addWidgets, changeWidget, removeWidget, describeWidgets };
