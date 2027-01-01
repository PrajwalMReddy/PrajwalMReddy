/**
 * End-to-end check of both MCP servers: sign-in (OAuth), the JSON-RPC transport at /api/mcp,
 * every tool, resource and prompt, and the local stdio server.
 * Run: npm run mcp:test
 *
 * Uses a throwaway database (TEST_DB below) and drops it afterwards; it never touches the
 * site's own data. Needs MONGODB_URI and JWT_SECRET in .env.
 */
import assert from 'assert';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
require('dotenv').config({ path: path.join(root, '.env'), quiet: true });

const TEST_DB = 'mcp_selftest_tmp';
process.env.MONGODB_DB = TEST_DB;
process.env.MCP_SECRET_KEY = process.env.MCP_SECRET_KEY || 'mcp-selftest-key';

const apiIndex = require('../api/index.js');
const { connectToDatabase } = require('../lib/db.js');
const { createToken, COOKIE_NAME } = require('../lib/auth.js');

let passed = 0;
async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log(`  ok  ${name}`);
    } catch (err) {
        console.error(`  FAIL ${name}\n${err.stack}`);
        process.exitCode = 1;
    }
}

async function call(method, url, { headers = {}, body } = {}) {
    let statusCode = 200;
    let text = '';
    const resHeaders = {};
    const req = {
        method,
        url,
        headers: { host: 'www.example.test', 'x-forwarded-proto': 'https', ...headers },
        body,
        socket: { remoteAddress: '127.0.0.1' },
        on() {},
    };
    const res = {
        headersSent: false,
        setHeader: (k, v) => { resHeaders[k.toLowerCase()] = v; },
        getHeader: (k) => resHeaders[k.toLowerCase()],
        status(code) { statusCode = code; return res; },
        writeHead(code, h = {}) { statusCode = code; Object.entries(h).forEach(([k, v]) => { resHeaders[k.toLowerCase()] = v; }); return res; },
        json(data) { text = JSON.stringify(data); return res; },
        send(data) { text = typeof data === 'string' ? data : JSON.stringify(data); return res; },
        redirect(code, loc) { statusCode = code; resHeaders.location = loc; return res; },
        write(chunk) { text += chunk; },
        end(data) { if (data) text += data; return res; },
    };
    await apiIndex(req, res);
    let data = text;
    try { data = text ? JSON.parse(text) : null; } catch (_) { /* html or sse */ }
    return { status: statusCode, headers: resHeaders, data };
}

const session = { cookie: `${COOKIE_NAME}=${createToken()}` };
let rpcId = 0;
async function rpc(method, params, headers = session) {
    const res = await call('POST', '/api/mcp', { headers, body: { jsonrpc: '2.0', id: ++rpcId, method, params } });
    assert.strictEqual(res.status, 200, JSON.stringify(res.data));
    assert.ok(!res.data.error, JSON.stringify(res.data.error));
    return res.data.result;
}
async function tool(name, args = {}) {
    const result = await rpc('tools/call', { name, arguments: args });
    const text = result.content[0].text;
    if (result.isError) throw new Error(`${name} failed: ${text}`);
    return JSON.parse(text);
}
async function toolError(name, args = {}) {
    const result = await rpc('tools/call', { name, arguments: args });
    assert.ok(result.isError, `${name} should have failed`);
    return result.content[0].text;
}

const db = await connectToDatabase();
assert.strictEqual(db.databaseName, TEST_DB, 'refusing to run against a non-test database');
await db.dropDatabase();

try {
    // ----- Transport and sign-in -----
    await test('server description is public; everything else needs sign-in', async () => {
        const info = await call('GET', '/.well-known/mcp');
        assert.strictEqual(info.status, 200);
        assert.ok(info.data.tools.includes('log_interaction'));
        const denied = await call('POST', '/api/mcp', { body: { jsonrpc: '2.0', id: 1, method: 'tools/list' } });
        assert.strictEqual(denied.status, 401);
        assert.match(denied.headers['www-authenticate'], /resource_metadata=/);
    });

    await test('OAuth: discovery, registration, approval, token, then MCP with the token', async () => {
        const meta = await call('GET', '/.well-known/oauth-authorization-server');
        assert.strictEqual(meta.data.token_endpoint, 'https://www.example.test/api/mcp/token');
        const resourceMeta = await call('GET', '/.well-known/oauth-protected-resource/api/mcp');
        assert.strictEqual(resourceMeta.status, 200);

        const redirect = 'https://claude.ai/api/mcp/auth_callback';
        const reg = await call('POST', '/api/mcp/register', { body: { client_name: 'Self-test', redirect_uris: [redirect] } });
        assert.ok(reg.data.client_id, JSON.stringify(reg.data));

        const approve = await call('POST', '/api/mcp/authorize', {
            body: { client_id: reg.data.client_id, redirect_uri: redirect, state: 's1', approved: 'true', secret_key: process.env.MCP_SECRET_KEY },
        });
        const location = approve.headers.location || approve.data?.redirect_url;
        assert.ok(location, `no redirect: ${JSON.stringify(approve.data).slice(0, 200)}`);
        const code = new URL(location).searchParams.get('code');
        assert.ok(code);

        const token = await call('POST', '/api/mcp/token', {
            body: { grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: reg.data.client_id },
        });
        assert.ok(token.data.access_token, JSON.stringify(token.data));
        const result = await rpc('tools/list', {}, { authorization: `Bearer ${token.data.access_token}` });
        assert.ok(result.tools.length > 20);
    });

    await test('API key as Bearer token and x-api-key both work; a wrong key does not', async () => {
        await rpc('ping', {}, { authorization: `Bearer ${process.env.MCP_SECRET_KEY}` });
        await rpc('ping', {}, { 'x-api-key': process.env.MCP_SECRET_KEY });
        const bad = await call('POST', '/api/mcp', { headers: { authorization: 'Bearer nope' }, body: { jsonrpc: '2.0', id: 1, method: 'ping' } });
        assert.strictEqual(bad.status, 401);
    });

    await test('initialize agrees on a protocol version; notifications get 202 and no body', async () => {
        const init = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } });
        assert.strictEqual(init.protocolVersion, '2025-03-26');
        const old = await rpc('initialize', { protocolVersion: '1999-01-01' });
        assert.strictEqual(old.protocolVersion, '2025-06-18');
        const note = await call('POST', '/api/mcp', { headers: session, body: { jsonrpc: '2.0', method: 'notifications/initialized' } });
        assert.strictEqual(note.status, 202);
        const unknown = await call('POST', '/api/mcp', { headers: session, body: { jsonrpc: '2.0', id: 9, method: 'nope' } });
        assert.strictEqual(unknown.data.error.code, -32601);
    });

    await test('every tool has a description and an object schema', async () => {
        const { tools } = await rpc('tools/list', {});
        for (const t of tools) {
            assert.ok(t.description.length > 10, t.name);
            assert.strictEqual(t.inputSchema.type, 'object', t.name);
        }
        assert.match(await toolError('no_such_tool'), /Unknown tool/);
    });

    // ----- Notes -----
    await test('notes: create, search, update body, get, archive, delete', async () => {
        const { created } = await tool('create_note', { title: 'Trip plan', content: '# Kyoto\nTemples and **food**', folder: 'Travel/Japan', pinned: true });
        assert.strictEqual(created.folder, 'Travel/Japan');
        const found = await tool('search_notes', { query: 'temples', folder: 'Travel' });
        assert.strictEqual(found.total, 1);
        assert.ok(found.notes[0].snippet.includes('Temples'));

        // A note edited on the website has blocks; a new body from MCP must replace them
        await db.collection('notes').updateOne({ title: 'Trip plan' }, { $set: { blocks: [{ id: 'b1', type: 'text', text: 'old' }] } });
        const { updated } = await tool('update_note', { id: created.id, content: 'New body' });
        assert.strictEqual(updated.content, 'New body');
        assert.strictEqual((await db.collection('notes').findOne({ title: 'Trip plan' })).blocks, null);

        const byTitle = await tool('get_note', { title: 'trip plan' });
        assert.strictEqual(byTitle.id, created.id);
        await tool('update_note', { id: created.id, archived: true });
        assert.strictEqual((await tool('search_notes', {})).total, 0);
        assert.strictEqual((await tool('search_notes', { includeArchived: true })).total, 1);
        await tool('delete_note', { id: created.id });
        assert.match(await toolError('get_note', { id: created.id }), /No note/);
        assert.match(await toolError('create_note', { title: '  ' }), /title is required/);
    });

    await test('notes: every kind of widget, in a new note and below what a note has', async () => {
        const widgets = [
            { type: 'heading', text: 'Kyoto' }, { type: 'text', text: 'Some **bold** text' },
            { type: 'todo', title: 'Pack', items: ['Passport', { text: 'Camera', done: true }] }, { type: 'list', items: ['a', 'b'], numbered: true },
            { type: 'callout', text: 'Mind <b>this</b>', kind: 'warning' }, { type: 'quote', text: 'Hi', author: 'Me' },
            { type: 'code', code: 'let a = 1;', language: 'javascript' }, { type: 'table', title: 'Costs', columns: ['Item', 'Cost'], rows: [['Hotel', 120], ['Food']], color: 'blue' },
            { type: 'link', url: 'example.com', title: 'Site' }, { type: 'image', url: 'https://example.com/a.png' }, { type: 'note_link', noteId: 'a'.repeat(24) },
            { type: 'progress', value: 40 }, { type: 'counter', value: 3, step: 2 }, { type: 'picker', options: ['Sushi', 'Ramen'] },
            { type: 'date', date: '2027-04-01' }, { type: 'countdown', title: 'Flight', dateTime: '2027-04-01T09:30' }, { type: 'status', status: 'done' }, { type: 'rating', value: 4 },
            { type: 'flashcards', cards: [{ front: 'Hello', back: 'Konnichiwa' }] }, { type: 'chart', values: [1, 2.5], labels: ['x, y', 'z'], style: 'line', target: 2 },
            { type: 'equation', latex: 'a^2' }, { type: 'divider' }, { type: 'habit', title: 'Walk', doneDays: ['2026-12-01'] }, { type: 'time_log', title: 'Work' },
            { type: 'toggle', on: true, onLabel: 'Away' }, { type: 'timeline', milestones: [{ title: 'Book', date: '2027-01-02', status: 'In progress' }] },
            { type: 'world_clock', clocks: [{ zone: 'Asia/Tokyo' }] }, { type: 'map', pins: [{ label: 'Temple', latitude: 35, longitude: 135.7 }] },
        ];
        const { created } = await tool('create_note', { title: 'Widgets', content: 'First', widgets });
        const stored = async () => db.collection('notes').findOne({ title: 'Widgets' });
        const { blocks, canvasRows } = await stored();
        assert.deepStrictEqual(blocks.map((b) => b.type), ['text', ...widgets.map((w) => w.type)]);
        assert.strictEqual(new Set(blocks.map((b) => b.id)).size, blocks.length);
        const find = (type) => blocks.find((b) => b.type === type);
        assert.deepStrictEqual(find('table').rows, [['Item', 'Cost'], ['Hotel', '120'], ['Food', '']]);
        assert.deepStrictEqual([find('chart').chartValues, find('chart').chartLabels, find('chart').chartTarget], ['1, 2.5', 'x y, z', '2']);
        assert.deepStrictEqual([find('todo').todos.map((t) => t.checked), find('status').status, find('toggle').toggleOn, find('link').url], [[false, true], 'Done', true, 'https://example.com']);
        assert.ok(!find('callout').text.includes('<b>'), 'a tag in plain text is not run');
        const area = (b) => ({ c: b.position.col, r: b.position.row, w: b.span, h: b.height });
        blocks.forEach((a, i) => blocks.slice(i + 1).forEach((b) => {
            const [p, q] = [area(a), area(b)];
            assert.ok(p.c + p.w <= q.c || q.c + q.w <= p.c || p.r + p.h <= q.r || q.r + q.h <= p.r, `${a.type} and ${b.type} overlap`);
            assert.ok(p.c + p.w <= 13 && p.r + p.h - 1 <= canvasRows);
        }));
        assert.ok(created.content.startsWith('First') && created.content.includes('- [x] Camera'));

        const { added, note } = await tool('add_note_widgets', { title: 'widgets', widgets: [{ type: 'progress', title: 'Later', value: 10 }] });
        assert.deepStrictEqual([added.length, added[0].title, note.id], [1, 'Later', created.id]);
        const after = await stored();
        assert.deepStrictEqual(after.blocks.slice(0, -1), blocks, 'what was there is kept');
        assert.strictEqual((await tool('search_notes', { query: 'later' })).total, 1);

        // A note that is only text keeps it as its first widget
        const plain = (await tool('create_note', { title: 'Plain', content: 'Only text' })).created;
        await tool('add_note_widgets', { id: plain.id, widgets: [{ type: 'divider' }] });
        assert.deepStrictEqual((await db.collection('notes').findOne({ title: 'Plain' })).blocks.map((b) => b.text), ['Only text', '']);

        assert.match(await toolError('add_note_widgets', { id: plain.id, widgets: [{ type: 'divider' }, { type: 'progress' }] }), /Widget 2: progress needs value/);
        // update_note takes them too, and no tool drops a field in silence
        const other = (await tool('create_note', { title: 'Other', content: 'Kept' })).created;
        const typesOf = async () => (await tool('get_note', { id: other.id })).widgets.map((w) => w.type);
        await tool('update_note', { id: other.id, folder: 'Work', widgets: [{ type: 'progress', value: 5 }] });
        assert.deepStrictEqual(await typesOf(), ['text', 'progress']);
        await tool('update_note', { id: other.id, content: 'New', widgets: [{ type: 'divider' }] });
        assert.deepStrictEqual(await typesOf(), ['text', 'divider']);
        assert.match(await toolError('update_note', { id: other.id, widgets: (await tool('get_note', { id: other.id })).widgets }), /update_note_widget/);
        assert.match(await toolError('update_note', { id: other.id, title: 'X', blocks: [] }), /has no blocks, so nothing was done/);
        assert.strictEqual((await tool('get_note', { id: other.id })).title, 'Other');
        await tool('delete_note', { id: other.id });
        assert.match(await toolError('add_note_widgets', { id: plain.id, widgets: [{ type: 'voice' }] }), /type must be one of/);
        assert.match(await toolError('add_note_widgets', { id: plain.id, widgets: [{ type: 'list', items: ['a'], url: 'x' }] }), /list has no url/);
        assert.strictEqual((await db.collection('notes').findOne({ title: 'Plain' })).blocks.length, 2, 'nothing is added when one is wrong');

        // One widget changed or removed, the rest untouched
        const read = async () => (await tool('get_note', { id: created.id })).widgets;
        const all = await read();
        const table = all.find((w) => w.type === 'table');
        assert.deepStrictEqual([table.title, table.color, table.columns, table.rows], ['Costs', 'blue', ['Item', 'Cost'], [['Hotel', '120'], ['Food', '']]]);
        for (const one of all) { // what is read can be sent back and changes nothing
            const { id, type, formulas, ...fields } = one;
            await tool('update_note_widget', { id: created.id, widgetId: id, changes: fields });
        }
        assert.deepStrictEqual(await read(), all);
        // Details the tools do not show are kept
        const _id = (await stored())._id;
        const at = async (type) => (await stored()).blocks.findIndex((b) => b.type === type);
        await db.collection('notes').updateOne({ _id }, { $set: {
            [`blocks.${await at('table')}.rows.1.0`]: '<b>Hotel</b>', [`blocks.${await at('table')}.columnFormats`]: [{}, { number: 'currency' }],
            [`blocks.${await at('habit')}.habitDays.2026-12-02`]: { done: false, note: 'Rain' }, [`blocks.${await at('progress')}.links`]: { percent: '{Costs}.B2' },
        } });
        const idOf = (type) => all.find((w) => w.type === type).id;
        const change = (type, changes) => tool('update_note_widget', { id: created.id, widgetId: idOf(type), changes });
        await change('table', { rows: [['Hotel', 150], ['Food', 80], ['Bus', 5]] });
        await change('habit', { doneDays: ['2026-12-03'] });
        const was = (await stored()).blocks;
        const { updated } = await change('todo', { items: Array.from({ length: 9 }, (_, i) => `Item ${i}`), color: null });
        assert.strictEqual(updated.items.length, 9);
        const now = await stored();
        const pickType = (list, type) => list.find((b) => b.type === type);
        assert.deepStrictEqual(pickType(now.blocks, 'table').rows, [['Item', 'Cost'], ['<b>Hotel</b>', '150'], ['Food', '80'], ['Bus', '5']]);
        assert.deepStrictEqual(pickType(now.blocks, 'table').columnFormats, [{}, { number: 'currency' }]);
        assert.deepStrictEqual(pickType(now.blocks, 'habit').habitDays, { '2026-12-03': { done: true }, '2026-12-02': { done: false, note: 'Rain' } });
        assert.strictEqual(pickType(now.blocks, 'map').position.row - pickType(was, 'map').position.row, pickType(now.blocks, 'todo').height - pickType(was, 'todo').height, 'what is below moves down');
        now.blocks.forEach((a, i) => now.blocks.slice(i + 1).forEach((b) => {
            const [p, q] = [area(a), area(b)];
            assert.ok(p.c + p.w <= q.c || q.c + q.w <= p.c || p.r + p.h <= q.r || q.r + q.h <= p.r, `${a.type} and ${b.type} overlap after a change`);
        }));
        assert.ok(now.content.includes('- [ ] Item 8') && !now.content.includes('Camera'));
        const refuse = (type, changes) => toolError('update_note_widget', { id: created.id, widgetId: idOf(type), changes });
        assert.match(await refuse('progress', { value: 5 }), /filled by a formula/);
        assert.match(await refuse('rating', { value: 9 }), /from 0 to 5/);
        assert.match(await refuse('divider', { title: 'x' }), /has no title/);
        assert.match(await refuse('todo', { width: 12 }), /no room/);
        assert.match(await toolError('update_note_widget', { id: created.id, widgetId: 'none', changes: { title: 'x' } }), /no widget with that id/);
        assert.deepStrictEqual((await change('table', { title: 'Prices' })).formulasUsingTheOldTitle, [idOf('progress')]);
        const gone = await tool('delete_note_widget', { id: created.id, widgetId: idOf('todo') });
        assert.strictEqual(gone.deleted.type, 'todo');
        const left = await stored();
        assert.deepStrictEqual(left.blocks.map((b) => b.id), now.blocks.map((b) => b.id).filter((id) => id !== idOf('todo')));
        assert.ok(!left.content.includes('Item 8') && left.content.includes('Prices'));
        for (const { id } of [created, plain]) await tool('delete_note', { id });
    });

    // ----- Tasks -----
    await test('tasks: create, list with filters, complete, clear a date, delete', async () => {
        const { created } = await tool('create_todo', { title: 'File taxes', priority: 'high', dueDate: '2026-04-15', tags: ['Money'], estimatedTime: 60 });
        assert.strictEqual(created.dueDate, '2026-04-15');
        await tool('create_todo', { title: 'Water plants', scheduledAt: '2026-04-10' });
        assert.strictEqual((await tool('list_todos', {})).total, 2);
        assert.strictEqual((await tool('list_todos', { tag: 'money' })).total, 1);
        assert.strictEqual((await tool('list_todos', { dueBefore: '2026-04-30' })).total, 1);
        const done = await tool('update_todo', { id: created.id, completed: true, dueDate: null });
        assert.strictEqual(done.updated.completed, true);
        assert.strictEqual(done.updated.dueDate, null);
        assert.strictEqual((await tool('list_todos', { completed: true })).total, 1);
        await tool('delete_todo', { id: created.id });
        assert.strictEqual((await tool('list_todos', { completed: true })).total, 0);
        assert.match(await toolError('update_todo', { id: 'abc', title: 'x' }), /valid task id/);
    });

    await test('a weekly task appears as dated occurrences, not as its template', async () => {
        await tool('create_todo', { title: 'Gym', recurrence: 'weekly', recurrenceDays: ['mon'], dueDate: new Date().toISOString().slice(0, 10) });
        const { todos } = await tool('list_todos', { search: 'gym' });
        assert.ok(todos.length >= 1);
        assert.ok(todos.every((t) => t.dueDate));
    });

    // ----- Budget -----
    await test('budget: expenses and income go through the site rules and add up', async () => {
        const e1 = await tool('add_expense', { item: 'Groceries', category: 'Food', cost: 40.5, date: '2026-03-02' });
        assert.strictEqual(e1.created.serialNumber, 1);
        assert.strictEqual(e1.created.date, '2026-03-02');
        await tool('add_expense', { item: 'Train', category: 'Travel', cost: 12, date: '2026-04-01' });
        await tool('add_income', { item: 'Salary', value: 1000, type: 'income', date: '2026-03-01' });
        const inc = await tool('add_income', { item: 'Loan back', value: 50, date: '2026-04-03' });
        assert.strictEqual(inc.created.type, 'repayment');
        assert.match(await toolError('add_expense', { item: 'Bad', category: 'Food', cost: -1 }), /non-negative/);

        const march = await tool('get_budget_summary', { year: 2026, month: 3 });
        assert.deepStrictEqual([march.totalIncome, march.totalExpenses, march.net], [1000, 40.5, 959.5]);
        const all = await tool('get_budget_summary', {});
        assert.strictEqual(all.incomeByType.repayment, 50);
        const trends = await tool('get_budget_trends', { year: 2026 });
        assert.deepStrictEqual(trends.trends.map((m) => m.month), ['2026-03', '2026-04']);
        assert.strictEqual((await tool('list_expenses', { category: 'food' })).total, 1);
        assert.strictEqual((await tool('list_expenses', { from: '2026-04-01' })).total, 1);
        assert.strictEqual((await tool('list_income', { type: 'income' })).totalValue, 1000);
    });

    // ----- Contacts -----
    await test('contacts: create, log an interaction with a follow-up, read back, update', async () => {
        const { created } = await tool('create_contact', { name: 'Asha Rao', company: 'Acme', tags: ['Mentor'], whereMet: 'Conference' });
        const logged = await tool('log_interaction', {
            personId: created.id, summary: 'Talked about internships', type: 'coffee', date: '2026-03-05',
            nextFollowUpAt: '2026-03-20', followUpNotes: 'Send resume',
        });
        assert.strictEqual(logged.logged.summary, 'Talked about internships');
        assert.strictEqual(logged.followUp.nextFollowUpAt, '2026-03-20');

        const contact = await tool('get_contact', { name: 'asha' });
        assert.strictEqual(contact.interactions.length, 1);
        assert.strictEqual(contact.interactions[0].summary, 'Talked about internships');
        assert.strictEqual(contact.lastInteractionAt.slice(0, 10), '2026-03-05');
        assert.strictEqual(contact.followUpNotes, 'Send resume');

        assert.strictEqual((await tool('search_contacts', { followUp: 'overdue' })).total, 1);
        const { updated } = await tool('update_contact', { id: created.id, followUpStatus: 'completed', role: 'Engineer' });
        assert.strictEqual(updated.followUpStatus, 'completed');
        assert.strictEqual(updated.role, 'Engineer');
        assert.strictEqual((await tool('search_contacts', { followUp: 'overdue' })).total, 0);
        const cleared = await tool('update_contact', { id: created.id, nextFollowUpAt: null });
        assert.strictEqual(cleared.updated.nextFollowUpAt, null);
        assert.match(await toolError('log_interaction', { personId: '0123456789abcdef01234567', summary: 'x' }), /Person not found/);
    });

    // ----- Sub-tasks and linking tasks to contacts -----
    await test('sub-tasks: create with some, add, tick off by title, rename, remove', async () => {
        const { created } = await tool('create_todo', { title: 'Move house', subtasks: ['Book van', 'Pack books'] });
        assert.strictEqual(created.subtasks.length, 2);
        const first = await tool('update_subtasks', { todoId: created.id, add: ['Change address'], complete: ['pack books'] });
        assert.deepStrictEqual([first.done, first.total], [1, 3]);
        const vanId = first.subtasks.find((st) => st.title === 'Book van').id;
        const second = await tool('update_subtasks', {
            todoId: created.id, complete: [String(vanId)], reopen: ['Pack books'], rename: [{ subtask: 'Change address', title: 'Update address' }], remove: ['Pack books'],
        });
        assert.deepStrictEqual(second.subtasks.map((st) => [st.title, st.completed]), [['Book van', true], ['Update address', false]]);
        assert.match(await toolError('update_subtasks', { todoId: created.id, complete: ['Nope'] }), /No sub-task "Nope"/);
        await tool('delete_todo', { id: created.id });
    });

    // ----- Reminders -----
    await test('reminders: create, next dates, upcoming window, update, delete', async () => {
        const now = new Date();
        const iso = (d) => d.toISOString().slice(0, 10);
        const inDays = (n) => iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + n)));
        const todayKey = inDays(0);

        const bday = await tool('create_reminder', { title: 'Mom birthday', date: `1970-${inDays(2).slice(5)}`, repeat: 'yearly', leadDays: 5 });
        assert.strictEqual(bday.created.nextDate, inDays(2));
        assert.strictEqual(bday.created.daysUntil, 2);
        const bill = await tool('create_reminder', { title: 'Rent', date: inDays(20), repeat: 'none', note: 'Pay landlord' });
        assert.strictEqual(bill.created.leadDays, 3);
        await tool('create_reminder', { title: 'Old appointment', date: '2020-01-01' });

        const all = await tool('list_reminders', {});
        assert.strictEqual(all.total, 3);
        assert.strictEqual(all.today, todayKey);
        assert.deepStrictEqual(all.reminders.map((r) => r.title), ['Mom birthday', 'Rent', 'Old appointment']);
        assert.strictEqual(all.reminders[2].nextDate, null);
        assert.deepStrictEqual((await tool('list_reminders', { dueOnly: true })).reminders.map((r) => r.title), ['Mom birthday']);
        assert.strictEqual((await tool('list_reminders', { withinDays: 30 })).total, 2);
        assert.strictEqual((await tool('list_reminders', { search: 'landlord' })).total, 1);

        const weekly = await tool('create_reminder', { title: 'Bins', date: '2020-01-06', repeat: 'weekly' });
        const next = new Date(`${weekly.created.nextDate}T00:00:00Z`);
        assert.strictEqual(next.getUTCDay(), 1, 'weekly reminder lands on the same weekday');
        assert.ok(weekly.created.daysUntil >= 0 && weekly.created.daysUntil < 7);

        await tool('delete_reminder', { id: weekly.created.id });

        const { updated } = await tool('update_reminder', { id: bill.created.id, leadDays: 30 });
        assert.strictEqual(updated.leadDays, 30);
        assert.strictEqual(updated.title, 'Rent');
        assert.strictEqual((await tool('list_reminders', { dueOnly: true })).total, 2);
        assert.match(await toolError('create_reminder', { title: 'Bad', date: '2026-02-30' }), /valid date/);
        assert.match(await toolError('delete_reminder', { id: weekly.created.id }), /Not found/);

        const briefing = await rpc('prompts/get', { name: 'daily_briefing', arguments: {} });
        assert.ok(briefing.messages[0].content.text.includes('Mom birthday'));
    });

    // ----- Budget corrections, stats and plan -----
    await test('budget: correct and delete entries, page stats, planner', async () => {
        const { expenses } = await tool('list_expenses', { search: 'train' });
        const fixed = await tool('update_expense', { id: expenses[0].id, cost: 15, date: '2026-02-20' });
        assert.strictEqual(fixed.updated.cost, 15);
        assert.strictEqual(fixed.updated.serialNumber, 1, 'renumbered by date');
        const extra = await tool('add_expense', { item: 'Mistake', category: 'Food', cost: 99, date: '2026-04-05' });
        await tool('delete_expense', { id: extra.created.id });
        assert.strictEqual((await tool('list_expenses', {})).total, 2);

        const { income } = await tool('list_income', { type: 'repayment' });
        const inc = await tool('update_income', { id: income[0].id, type: 'income', value: 60 });
        assert.deepStrictEqual([inc.updated.type, inc.updated.value], ['income', 60]);
        const extraIncome = await tool('add_income', { item: 'Oops', value: 5 });
        await tool('delete_income', { id: extraIncome.created.id });
        assert.match(await toolError('update_expense', { id: expenses[0].id, cost: -3 }), /non-negative/);
        assert.match(await toolError('update_income', { id: income[0].id }), /Nothing to change/);

        const stats = await tool('get_budget_stats', {});
        assert.strictEqual(stats.funds.totalFunds, 1060);
        assert.strictEqual(stats.spending.expenses, 55.5);
        assert.ok(stats.transactionStats && stats.ayana && Array.isArray(stats.categories));
        assert.strictEqual(stats.chartData, undefined);

        await db.collection('budget_plans').insertOne({ ayanaNumber: 5, ayanaBudgeted: 600, monthlyBudgeted: { '2026-03': 100 }, monthlyItems: [{ id: 'x', month: '2026-03', item: 'Rent', category: 'Home', amount: 80 }] });
        const plan = await tool('get_budget_plan', {});
        assert.strictEqual(plan.plans.length, 1);
        assert.deepStrictEqual(plan.plans[0].plannedItems, [{ month: '2026-03', item: 'Rent', category: 'Home', amount: 80 }]);
        assert.strictEqual((await tool('get_budget_plan', { ayanaNumber: 2 })).plans.length, 0);
    });

    // ----- More contact actions -----
    await test('contacts: link a task, correct and delete an interaction, delete a contact', async () => {
        const { created: person } = await tool('create_contact', { name: 'Ravi Kumar' });
        const { created: todo } = await tool('create_todo', { title: 'Send Ravi the deck', contactId: person.id });
        assert.strictEqual(todo.personName, 'Ravi Kumar');
        const unlinked = await tool('update_todo', { id: todo.id, contactId: null });
        assert.strictEqual(unlinked.updated.personName, undefined);
        await tool('update_todo', { id: todo.id, contactId: person.id });
        assert.match(await toolError('create_todo', { title: 'x', contactId: '0123456789abcdef01234567' }), /not found/i);

        await tool('log_interaction', { personId: person.id, summary: 'Old chat', date: '2026-01-10' });
        const second = await tool('log_interaction', { personId: person.id, summary: 'Lunch', date: '2026-02-01' });
        const fixed = await tool('update_interaction', { id: second.logged.id, summary: 'Lunch at the cafe', type: 'coffee' });
        assert.deepStrictEqual([fixed.updated.summary, fixed.updated.type], ['Lunch at the cafe', 'coffee']);
        await tool('delete_interaction', { id: second.logged.id });
        const after = await tool('get_contact', { id: person.id });
        assert.strictEqual(after.interactions.length, 1);
        assert.strictEqual(after.lastInteractionAt.slice(0, 10), '2026-01-10');

        await tool('delete_contact', { id: person.id });
        assert.match(await toolError('get_contact', { id: person.id }), /not found/i);
        const kept = (await tool('list_todos', { search: 'deck' })).todos[0];
        assert.ok(kept, 'linked task is kept');
        assert.strictEqual(kept.personName, undefined);
        await tool('delete_todo', { id: todo.id });
    });

    // ----- Screen time -----
    await test('screen time: save a day twice, totals, categories, limits', async () => {
        const send = (method, url, body) => call(method, url, { headers: session, body });
        assert.strictEqual((await call('GET', '/api/screen-time?from=2026-03-01&to=2026-03-02')).status, 401);
        assert.strictEqual((await send('GET', '/api/screen-time?from=2026-03-02&to=2026-03-01')).status, 400);
        const entries = [
            { app: 'chrome', name: 'Google Chrome', site: 'YouTube.com', hours: { 9: 1200, 22: 600, 30: 50 } },
            { app: 'code', name: 'Visual Studio Code', site: '', hours: { 10: 3000 } },
            { app: '', hours: { 1: 5 } },
        ];
        const day = '/api/screen-time/days/abcdef123456_2026-03-01';
        for (let i = 0; i < 2; i++) assert.strictEqual((await send('PUT', day, { deviceName: 'PC', entries })).data.saved, 2);
        assert.strictEqual((await send('PUT', '/api/screen-time/days/abcdef123456_2026-02-30', { entries })).status, 400);
        const got = await tool('get_screen_time', { from: '2026-03-01' });
        assert.strictEqual(got.totalMinutes, 80);
        assert.deepStrictEqual(got.minutesByCategory, { Other: 80 }, 'Other until there are categories');
        assert.deepStrictEqual(got.items.map((i) => [i.key, i.minutes]), [['app:code', 50], ['site:youtube.com', 30]]);

        const limited = await tool('update_screen_time_item', { key: 'site:youtube.com', dailyLimitMinutes: 20 });
        assert.deepStrictEqual(limited.updated, { key: 'site:youtube.com', category: 'Other', dailyLimitMinutes: 20 });
        await tool('update_screen_time_item', { key: 'site:youtube.com', category: ' Watching ' });
        const [item] = (await tool('get_screen_time', { from: '2026-03-01' })).items.slice(1);
        assert.deepStrictEqual([item.category, item.dailyLimitMinutes], ['Watching', 20], 'one change keeps the other');
        assert.strictEqual((await send('PUT', day, { deviceName: 'PC', entries })).data.saved, 2);
        assert.deepStrictEqual((await tool('get_screen_time', { from: '2026-03-01' })).minutesByCategory,
            { Watching: 30, Other: 50 }, 'a chosen category stays');
        assert.match(await toolError('update_screen_time_item', { key: 'nonsense' }), /item key/);

        // Left over from when things could be excluded: recorded like the rest
        const settings = async (change) => send('PUT', '/api/screen-time/settings', change);
        const { categories: [watching], items } = (await settings({ item: { key: 'app:code', ignored: true, kind: 'focus' } })).data;
        assert.deepStrictEqual(items, [{ key: 'site:youtube.com', category: watching.id, limit: 20 }]);

        for (const name of ['watching', 'OTHER', ' ']) assert.strictEqual((await settings({ category: { name } })).status, 400, name);
        assert.strictEqual((await settings({ item: { key: 'app:code', category: 'nope' } })).status, 400);
        const { data: two } = await settings({ category: { name: 'ಕೆಲಸ' } });
        assert.deepStrictEqual(two.categories.map((c) => [c.name, c.color]), [['Watching', 0], ['ಕೆಲಸ', 1]]);
        await tool('update_screen_time_item', { key: 'app:code', category: 'ಕೆಲಸ' });
        assert.deepStrictEqual((await tool('update_screen_time_category', { name: 'watching', newName: 'Videos' })).categories, ['Videos', 'ಕೆಲಸ']);
        assert.deepStrictEqual((await tool('get_screen_time', { from: '2026-03-01' })).minutesByCategory, { Videos: 30, 'ಕೆಲಸ': 50, Other: 0 });
        await tool('update_screen_time_category', { name: 'Videos', delete: true });
        assert.deepStrictEqual((await tool('get_screen_time', { from: '2026-03-01' })).minutesByCategory, { 'ಕೆಲಸ': 50, Other: 30 });
        assert.strictEqual((await tool('get_screen_time', { from: '2026-03-01' })).items[1].dailyLimitMinutes, 20, 'its limit stays');
        assert.match(await toolError('update_screen_time_category', { name: 'Videos', delete: true }), /No such category/);
        assert.strictEqual((await send('PUT', day, { entries })).data.saved, 2);
        assert.strictEqual((await send('DELETE', '/api/screen-time')).status, 405);
    });

    // ----- Library -----
    await test('library files: upload in parts, read back, list, rename, delete, back up', async () => {
        const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(3 * 1024 * 1024, 7)]);
        const send = (method, url, body) => call(method, url, { headers: session, body });
        assert.strictEqual((await call('GET', '/api/library')).status, 401);
        assert.strictEqual((await send('POST', '/api/library', { name: 'x.html', size: 9, mime: 'text/html' })).status, 415);
        assert.strictEqual((await send('POST', '/api/library', { name: 'x.pdf', size: 201 * 1024 * 1024 })).status, 413);
        process.env.LIBRARY_TOTAL_MB = '0';
        assert.strictEqual((await send('POST', '/api/library', { name: 'x.pdf', size: 9 })).status, 507);
        delete process.env.LIBRARY_TOTAL_MB;

        const { data: made } = await send('POST', '/api/library', { name: 'Tax ಕಡತ.pdf', size: pdf.length });
        assert.strictEqual(made.chunkCount, 2);
        const part = (n) => pdf.subarray(n * made.chunkSize, (n + 1) * made.chunkSize);
        const put = (n, bytes) => send('PUT', `/api/library/${made.id}/chunks/${n}`, { data: bytes.toString('base64') });
        assert.strictEqual((await put(0, Buffer.alloc(made.chunkSize, 1))).status, 415);
        assert.strictEqual((await put(0, part(0))).status, 200);
        assert.strictEqual((await put(1, part(0))).status, 400);
        assert.strictEqual((await put(2, part(1))).status, 404);
        assert.strictEqual((await send('POST', `/api/library/${made.id}/complete`)).status, 409);
        assert.strictEqual((await tool('list_library')).total, 0, 'an unfinished upload is not listed');
        await put(1, part(1));
        await put(1, part(1));
        assert.strictEqual((await send('POST', `/api/library/${made.id}/complete`)).status, 200);
        assert.strictEqual((await put(1, part(1))).status, 409);

        const { connectToDatabase: db } = require('../lib/db.js');
        const stored = await (await db()).collection('file_chunks').find({}).sort({ _id: 1 }).toArray();
        assert.ok(Buffer.concat(stored.map((c) => Buffer.from(c.data.buffer))).equals(pdf));

        const { getBackupPage } = require('../services/databaseManager.js');
        const first = await getBackupPage({ name: 'file_chunks' });
        const second = await getBackupPage({ name: 'file_chunks', after: first.next });
        assert.deepStrictEqual([first.docs.length, second.docs.length, second.next], [1, 1, null]);
        assert.ok(JSON.stringify(first).length < 4 * 1024 * 1024, 'a backup page fits in one response');

        const words = `/api/library/${made.id}/words/2`;
        const lines = [[0.1, 0.02, [['ಮೂಕಜ್ಜಿಯ', 0.2, 0.1], ['78', 0.4, 0.05]]]];
        assert.strictEqual((await call('GET', words)).status, 401);
        assert.deepStrictEqual((await send('GET', words)).data, { lines: null });
        assert.strictEqual((await send('PUT', words, { lines: [['x']] })).status, 400);
        assert.strictEqual((await send('PUT', words, { lines })).status, 200);
        assert.deepStrictEqual((await send('GET', words)).data, { lines });
        assert.strictEqual((await send('GET', words.replace(/2$/, '0'))).status, 404);

        const listening = `/api/library/${made.id}/listening`;
        const audio = `/api/library/${made.id}/audio/2`;
        const sound = { format: 3, voice: 'am_michael', seconds: 1.5, marks: [[0, [[2, 0, 0, 3, 7]]]], data: Buffer.from('sound').toString('base64') };
        assert.strictEqual((await call('GET', listening)).status, 401);
        assert.strictEqual((await call('GET', audio)).status, 401);
        assert.strictEqual((await call('GET', '/api/listening')).status, 401);
        assert.deepStrictEqual((await send('GET', listening)).data, { voice: 'am_michael', wanted: false, needed: false, next: null, pageCount: 0, place: null, making: false, bytes: 0, pages: [] });
        assert.strictEqual((await send('PUT', listening, { place: { page: 0, time: 1, at: 1 } })).status, 400);
        assert.strictEqual((await send('PUT', listening, { wanted: true, pageCount: 3, place: { page: 2, time: 4, at: 2000 } })).status, 200);
        await send('PUT', listening, { place: { page: 1, time: 0, at: 1000 } });
        assert.deepStrictEqual((await send('GET', '/api/listening')).data.map(({ id }) => id), [made.id]);
        assert.strictEqual((await send('POST', listening, { maker: 'computer-one' })).status, 200);
        assert.strictEqual((await send('POST', listening, { maker: 'computer-two' })).status, 409);
        assert.strictEqual((await send('POST', listening, { maker: 'computer-one' })).status, 200, 'goes on after a reload');
        assert.strictEqual((await send('POST', listening, { maker: 'computer-one', done: true })).status, 200);
        assert.strictEqual((await send('POST', listening, { maker: 'computer-two' })).status, 200);
        assert.strictEqual((await send('GET', audio)).status, 404);
        assert.strictEqual((await send('PUT', audio, { ...sound, voice: 'af_heart' })).status, 409);
        assert.strictEqual((await send('PUT', audio, { ...sound, data: '' })).status, 400);
        assert.strictEqual((await send('PUT', audio, { ...sound, format: undefined })).status, 400);
        const { format, ...silent } = sound;
        await (await db()).collection('file_audio').insertOne({ _id: `${made.id}:2`, ...silent });
        assert.strictEqual((await send('GET', audio)).status, 404, 'pages of an earlier format are not made yet');
        assert.deepStrictEqual((await send('GET', listening)).data.pages, []);
        const withAudio = async () => (await tool('list_library', { status: 'audio' })).items.map(({ id }) => id);
        assert.deepStrictEqual(await withAudio(), [], 'audio of an earlier format does not count');
        assert.strictEqual((await send('PUT', audio, sound)).status, 200);
        assert.deepStrictEqual(await withAudio(), [made.id]);
        assert.strictEqual((await send('GET', '/api/library')).data[0].hasAudio, true);
        assert.strictEqual((await send('PUT', audio.replace(/2$/, '3'), { ...sound, seconds: 0, marks: [], data: '' })).status, 200);
        assert.deepStrictEqual((await send('GET', audio)).data, { seconds: 1.5, marks: sound.marks, data: sound.data });
        const known = (await send('GET', listening)).data;
        assert.deepStrictEqual([known.pages, known.place, known.making, known.bytes], [[[2, 1.5], [3, 0]], { page: 2, time: 4, at: 2000 }, true, 5]);
        assert.deepStrictEqual([known.needed, known.next], [false, null], 'made to the end');
        // Only one to two hours after the place are made; what was heard stays
        const makePage = async (page, seconds) => (await send('PUT', audio.replace(/2$/, page), { ...sound, seconds })).data.next;
        const isListed = async () => (await send('GET', '/api/listening')).data.length === 1;
        await send('PUT', listening, { pageCount: 9 });
        assert.strictEqual(await isListed(), true);
        assert.strictEqual(await makePage(4, 3000), 5);
        assert.strictEqual(await makePage(5, 3000), 6);
        assert.strictEqual(await isListed(), false, 'more than an hour is enough');
        assert.strictEqual(await makePage(6, 3000), null, 'two hours are ready');
        await send('PUT', listening, { place: { page: 5, time: 2500, at: 3000 } });
        assert.strictEqual(await isListed(), true, 'less than an hour is left');
        assert.strictEqual((await send('GET', listening)).data.next, 7);
        assert.strictEqual((await send('GET', listening)).data.pages.length, 5);
        await send('PUT', listening, { place: { page: 9, time: 0, at: 4000 } });
        assert.strictEqual((await send('GET', listening)).data.next, 9);
        assert.strictEqual(await makePage(9, 10), null, 'nothing after the last page');
        assert.strictEqual(await isListed(), false);
        await send('PUT', listening, { place: { page: 1, time: 0, at: 5000 } });
        assert.strictEqual((await send('GET', listening)).data.next, 1, 'back to a part that was skipped');
        await send('PUT', listening, { place: { page: 5, time: 0, at: 6000 }, more: true });
        assert.strictEqual(await isListed(), true, 'more was asked for');
        await send('PUT', listening, { voice: 'af_heart' });
        assert.strictEqual((await send('GET', listening)).data.voice, 'am_michael', 'there is one voice');

        assert.strictEqual((await tool('list_library', { search: 'ಕಡತ' })).items[0].id, made.id);
        assert.strictEqual((await tool('update_library_item', { id: made.id, name: ' Tax  2026.pdf ' })).updated.name, 'Tax 2026.pdf');
        await tool('delete_library_item', { id: made.id });
        assert.strictEqual((await tool('list_library')).total, 0);
        assert.strictEqual(await (await db()).collection('file_chunks').countDocuments(), 0);
        assert.strictEqual(await (await db()).collection('file_words').countDocuments(), 0);
        assert.strictEqual(await (await db()).collection('file_audio').countDocuments(), 0);
        assert.match(await toolError('delete_library_item', { id: made.id }), /not found/i);
    });

    await test('library links: save, no repeats, mark read, delete; private addresses are never fetched', async () => {
        const { isPublicAddress, readMeta, embedUrl } = require('../lib/linkPreview.js');
        ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '172.20.0.1', '100.64.0.1', '0.0.0.0', '::1', '::ffff:127.0.0.1', 'fe80::1', 'fd00::1', '2002:7f00:1::'].forEach((ip) =>
            assert.strictEqual(isPublicAddress(ip), false, ip));
        ['8.8.8.8', '2606:4700:4700::1111'].forEach((ip) => assert.strictEqual(isPublicAddress(ip), true, ip));
        assert.strictEqual(readMeta(`<meta content='A > "B"' property="og:title">`)['og:title'], 'A > "B"');
        assert.strictEqual(embedUrl('https://youtu.be/dQw4w9WgXcQ?t=3'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
        assert.strictEqual(embedUrl('https://notyoutube.com/watch?v=dQw4w9WgXcQ'), null);

        for (const bad of ['', 'javascript:alert(1)', 'file:///etc/passwd', 'localhost:3000', 'https://me:pw@example.com']) {
            assert.match(await toolError('save_to_library', { url: bad }), /not a web address/, bad);
        }
        // .invalid never resolves, and the metadata address is refused: both are saved without a preview
        const { saved } = await tool('save_to_library', { url: 'www.page.invalid/story?utm_source=x&id=4' });
        assert.deepStrictEqual([saved.url, saved.name, saved.type, saved.read], ['https://www.page.invalid/story?id=4', 'page.invalid/story', 'website', false]);
        assert.strictEqual((await tool('save_to_library', { url: 'https://www.page.invalid/story?id=4' })).alreadySaved.id, saved.id);
        const inside = (await tool('save_to_library', { url: 'http://169.254.169.254/latest', name: 'Inside' })).saved;
        assert.strictEqual(inside.description, undefined);

        // A story from the news card keeps its headline and publisher
        const story = (await call('POST', '/api/library', { headers: session, body: { url: 'https://news.google.com/rss/articles/abc?oc=5', name: 'Headline', site: 'The Paper' } })).data;
        assert.deepStrictEqual([story.name, story.site, story.description], ['Headline', 'The Paper', '']);
        await tool('delete_library_item', { id: story.id });

        assert.strictEqual((await tool('update_library_item', { id: saved.id, read: true })).updated.read, true);
        assert.deepStrictEqual((await tool('list_library', { status: 'unread' })).items.map((i) => i.id), [inside.id]);
        assert.strictEqual((await tool('list_library', { search: 'story' })).total, 1);
        assert.deepStrictEqual((await tool('update_library_item', { id: saved.id, tags: ['#ಕೆಲಸ', 'Work, work', ' '] })).updated.tags, ['ಕೆಲಸ', 'Work']);
        assert.deepStrictEqual((await tool('save_to_library', { url: 'https://www.page.invalid/story?id=4', tags: ['work', 'Later'] })).alreadySaved.tags, ['ಕೆಲಸ', 'Work', 'Later']);
        assert.deepStrictEqual((await tool('list_library', { tag: 'work' })).items.map((i) => i.id), [saved.id]);
        assert.strictEqual((await tool('list_library', { search: 'later' })).total, 1);
        assert.deepStrictEqual((await tool('update_library_item', { id: saved.id, tags: [] })).updated.tags, []);
        assert.strictEqual((await tool('update_library_item', { id: saved.id, folder: ' /ಕೆಲಸ/Ideas/ ' })).updated.folder, 'ಕೆಲಸ/Ideas');
        assert.deepStrictEqual((await tool('list_library', { folder: 'ಕೆಲಸ' })).items.map((i) => i.id), [saved.id]);
        assert.strictEqual((await tool('save_to_library', { url: 'https://www.page.invalid/story?id=4', folder: 'Other' })).alreadySaved.folder, 'ಕೆಲಸ/Ideas');
        assert.strictEqual((await tool('save_to_library', { url: 'http://169.254.169.254/latest', folder: 'Other' })).alreadySaved.folder, 'Other');
        assert.strictEqual((await tool('update_library_item', { id: saved.id, folder: '' })).updated.folder, undefined);
        assert.strictEqual((await tool('list_library', { folder: 'Work' })).total, 0);
        await tool('delete_library_item', { id: saved.id });
        await tool('delete_library_item', { id: inside.id });
        assert.strictEqual((await tool('list_library')).total, 0);
    });

    await test('library PDFs from the web: downloaded, readable, retried, limited', async () => {
        // The server refuses private addresses, so a public name is led to a local one here only
        const http = require('http');
        const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(5 * 1024 * 1024, 7)]);
        let down = true;
        const web = http.createServer((q, s) => {
            const answer = (status, headers, body) => { s.writeHead(status, headers); s.end(body); };
            if (q.url === '/late.pdf' && down) return answer(503, {}, '');
            if (q.url === '/moved') return answer(302, { Location: '/get?id=1' }, '');
            if (q.url === '/get?id=1') return answer(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="x.pdf"; filename*=UTF-8''%E0%B2%95%20a.pdf` }, pdf);
            if (q.url === '/fake.pdf') return answer(200, { 'Content-Type': 'application/pdf' }, '<html>Sign in</html>');
            if (q.url === '/big.pdf') return answer(200, { 'Content-Type': 'application/pdf', 'Content-Length': 201 * 1024 * 1024 }, '');
            if (q.url === '/endless.pdf') {
                s.writeHead(200, { 'Content-Type': 'application/pdf' });
                s.write('%PDF-1.4');
                const more = () => { while (!s.destroyed && s.write(Buffer.alloc(1024 * 1024))); };
                s.on('drain', more).on('error', () => {});
                return more();
            }
            if (q.url === '/cut.pdf') {
                s.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': pdf.length });
                return s.write(pdf.subarray(0, 3 * 1024 * 1024), () => s.destroy());
            }
            if (q.url === '/viewer.pdf') return answer(200, { 'Content-Type': 'text/html' }, '<title>A viewer</title>');
            return answer(200, { 'Content-Type': 'application/pdf; charset=binary' }, pdf);
        });
        await new Promise((ready) => web.listen(0, '127.0.0.1', ready));
        const realGet = http.get;
        http.get = (url, options, done) => (new URL(url).hostname !== 'files.example.com' ? realGet(url, options, done)
            : realGet({ host: '127.0.0.1', port: web.address().port, path: url.pathname + url.search, signal: options.signal, headers: options.headers }, done));
        const { connectToDatabase: connect } = require('../lib/db.js');
        const chunks = (await connect()).collection('file_chunks');
        const files = (await connect()).collection('files');
        const save = async (path) => (await call('POST', '/api/library', { headers: session, body: { url: `http://files.example.com${path}` } })).data;
        const remove = (item) => tool('delete_library_item', { id: item.id });
        try {
            const paper = await save('/papers/My%20paper.pdf');
            assert.deepStrictEqual([paper.type, paper.source, paper.name, paper.size, paper.chunkCount, paper.site], ['pdf', 'file', 'My paper.pdf', pdf.length, 3, 'files.example.com']);
            const stored = await chunks.find({ _id: { $regex: `^${paper.id}:` } }).sort({ _id: 1 }).toArray();
            assert.ok(Buffer.concat(stored.map((c) => Buffer.from(c.data.buffer))).equals(pdf));
            assert.strictEqual((await call('GET', `/api/library/${paper.id}/chunks/2`, { headers: session })).status, 200);
            assert.deepStrictEqual([(await save('/papers/My%20paper.pdf')).existed, (await tool('list_library')).items[0].url], [true, paper.url]);

            const moved = await save('/moved');
            assert.deepStrictEqual([moved.name, moved.type], ['ಕ a.pdf', 'pdf']);

            const late = await save('/late.pdf');
            assert.deepStrictEqual([late.source, late.pdfProblem], ['link', 'failed']);
            await tool('update_library_item', { id: late.id, name: 'Mine', read: true });
            down = false;
            const now = await save('/late.pdf');
            assert.deepStrictEqual([now.replaced, now.name, now.read, now.type, now.createdAt], [late.id, 'Mine', true, 'pdf', late.createdAt]);
            assert.strictEqual((await tool('list_library')).total, 3);

            for (const [path, problem] of [['/fake.pdf', 'failed'], ['/cut.pdf', 'failed'], ['/big.pdf', 'tooLarge'], ['/endless.pdf', 'tooLarge']]) {
                // 200 MB would take too long to store from here, so for that one the pieces are thrown away
                const { prototype } = chunks.constructor;
                const { replaceOne } = prototype;
                if (path === '/endless.pdf') prototype.replaceOne = async () => ({});
                const item = await save(path).finally(() => { prototype.replaceOne = replaceOne; });
                assert.deepStrictEqual([item.source, item.pdfProblem], ['link', problem], path);
                await remove(item);
            }
            const viewer = await save('/viewer.pdf');
            assert.deepStrictEqual([viewer.source, viewer.name, viewer.pdfProblem], ['link', 'A viewer', undefined]);
            for (const item of [paper, moved, now, viewer]) await remove(item);
            assert.deepStrictEqual([await chunks.countDocuments(), await files.countDocuments()], [0, 0], 'nothing is left behind');
        } finally {
            http.get = realGet;
            web.close();
            web.closeAllConnections();
        }
    });

    await test('new items keep the id the desktop app gave them, and are saved once however often they are sent', async () => {
        const { ObjectId } = require('mongodb');
        const { connectToDatabase: connect } = require('../lib/db.js');
        const db = await connect();
        const send = (path, id, body) => call('POST', path, { headers: { ...session, 'x-item-id': id }, body });
        const person = new ObjectId().toString();
        const made = [
            ['/api/networking/people', 'networking_people', { name: 'Sent Twice' }, person],
            ['/api/networking/interactions', 'networking_interactions', { personId: person, date: '2026-12-25', summary: 'Met' }],
            ['/api/todos', 'todos', { title: 'Sent twice' }],
            ['/api/notes', 'notes', { title: 'Sent twice', content: 'x' }],
            ['/api/notes/media', 'note_media', { mime: 'audio/webm', data: 'AAAA', duration: 1 }],
            ['/api/reminders', 'recurring_reminders', { title: 'Sent twice', date: '2027-01-01' }],
            ['/api/budget/expenses', 'expenses', { date: '2026-12-25', item: 'Sent twice', category: 'Food', cost: 1 }],
            ['/api/budget/income', 'income', { date: '2026-12-25', item: 'Sent twice', value: 1, type: 'income' }],
            ['/api/budget/planner', 'budget_plans', { ayanaNumber: 99 }],
            ['/api/library', 'library_links', { url: 'https://twice.invalid/page' }],
        ];
        const ids = made.map(([, , , id = new ObjectId().toString()]) => id);
        for (const [i, [path, , body]] of made.entries()) {
            const id = ids[i];
            const answers = [await send(path, id, body), await send(path, id, body)];
            assert.deepStrictEqual(answers.map(({ data }) => data.id), [id, id], path);
            assert.ok(answers.every(({ status }) => status === 201 || status === 200), path);
            const { existed, ...second } = answers[1].data;
            assert.deepStrictEqual(Object.keys(second).sort(), Object.keys(answers[0].data).sort(), `${path}: the same answer`);
        }
        for (const [i, [path, name]] of made.entries()) {
            const { deletedCount } = await db.collection(name).deleteMany({ _id: new ObjectId(ids[i]) });
            assert.strictEqual(deletedCount, 1, `${path} is kept in ${name}`);
        }
        const own = await send('/api/reminders', 'not-an-id', { title: 'Own id', date: '2027-01-01' });
        assert.match(own.data.id, /^[a-f0-9]{24}$/);
        await db.collection('recurring_reminders').deleteOne({ _id: new ObjectId(own.data.id) });
    });

    await test('deleting a note, reminder or contact leaves nothing of it in the database', async () => {
        const { ObjectId } = require('mongodb');
        const { connectToDatabase: connect } = require('../lib/db.js');
        const db = await connect();
        const media = db.collection('note_media');
        const send = async (method, path, body) => (await call(method, path, { headers: session, body })).data;
        const exists = async (id) => Boolean(await media.findOne({ _id: new ObjectId(id) }));
        const record = async () => (await send('POST', '/api/notes/media', { mime: 'audio/webm', data: 'AAAA', duration: 1 })).id;
        const noteWith = (mediaId) => send('POST', '/api/notes', { title: 'Delete me', blocks: [{ id: 'v', type: 'voice', mediaId }] });

        const shared = await record();
        const [first, copy] = [await noteWith(shared), await noteWith(shared)];
        await send('DELETE', `/api/notes/${first.id}`);
        assert.ok(await exists(shared), 'a copy of the note still uses it');
        await send('DELETE', `/api/notes/${copy.id}`);
        assert.ok(!(await exists(shared)), 'gone with the last note');

        // Its widget was removed, or its note never saved
        const loose = await record();
        const kept = await record();
        const note = await noteWith(kept);
        await send('GET', '/api/notes');
        assert.ok((await media.findOne({ _id: new ObjectId(loose) })).orphanedAt, 'marked first, so an undo still works');
        const longAgo = { $set: { orphanedAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } };
        await media.updateMany({ _id: { $in: [loose, kept].map((id) => new ObjectId(id)) } }, longAgo);
        await send('GET', '/api/notes');
        assert.deepStrictEqual([await exists(loose), await exists(kept)], [false, true]);
        assert.strictEqual((await media.findOne({ _id: new ObjectId(kept) })).orphanedAt, undefined);
        await send('DELETE', `/api/notes/${note.id}`);

        const reminder = await send('POST', '/api/reminders', { title: 'Delete me', date: '2027-01-01' });
        const person = await send('POST', '/api/networking/people', { name: 'Delete Me' });
        const keys = [`reminder:${reminder.id}:2027-01-01`, `cold:${person.id}:`];
        for (const key of keys) await send('PUT', '/api/notifications/read', { key });
        const marks = () => db.collection('notification_reads').countDocuments({ key: { $in: keys } });
        assert.strictEqual(await marks(), 2);
        await send('DELETE', `/api/reminders/${reminder.id}`);
        await send('DELETE', `/api/networking/people/${person.id}`);
        assert.strictEqual(await marks(), 0);
    });

    // ----- Website content -----
    await test('website content: read, replace, and Konami levels share one copy', async () => {
        const home = await tool('get_cms_content', { type: 'home' });
        assert.ok(home.title.en);
        await tool('update_cms_content', { type: 'quotes', data: [{ id: 'q1', text: { en: 'Hi', kn: 'ನಮಸ್ಕಾರ' } }] });
        assert.strictEqual((await tool('get_cms_content', { type: 'quotes' }))[0].id, 'q1');
        await tool('update_cms_content', { type: 'konami', data: [{ id: 'level-1' }] });
        assert.deepStrictEqual(await tool('get_cms_content', { type: 'konami' }), [{ id: 'level-1' }]);
        const levels = await call('GET', '/api/konami/levels');
        assert.deepStrictEqual(levels.data, [{ id: 'level-1' }]);
        assert.match(await toolError('update_cms_content', { type: 'konami', data: {} }), /array/);
        const now = await tool('get_cms_content', { type: 'now' });
        assert.deepStrictEqual(now.sections.map((s) => s.id), ['reading']);
        now.sections[0].items = [{ id: 'r1', text: { en: 'A book', kn: 'ಒಂದು ಹೊತ್ತಿಗೆ' }, url: '', date: '2026-12-06', note: { en: 'Good', kn: 'ಚೆನ್ನಾಗಿದೆ' } }];
        await tool('update_cms_content', { type: 'now', data: now });
        const savedItem = (await tool('get_cms_content', { type: 'now' })).sections[0].items[0];
        assert.strictEqual(savedItem.id, 'r1');
        assert.strictEqual(savedItem.date, '2026-12-06');
        assert.strictEqual(savedItem.note.en, 'Good');
        const updates = await tool('get_cms_content', { type: 'updates' });
        assert.deepStrictEqual(updates.items, []);
        updates.items = [{ id: 'u1', text: { en: 'Moved', kn: 'ಊರು ಬದಲಿಸಿದೆ' }, url: '', date: '2026-12-31' }];
        await tool('update_cms_content', { type: 'updates', data: updates });
        assert.strictEqual((await tool('get_cms_content', { type: 'updates' })).items[0].id, 'u1');
    });

    await test('CMS pictures: upload, show to everyone, list, back up, delete', async () => {
        const send = (method, url, body) => call(method, url, { headers: session, body });
        const png = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(1900 * 1024, 7)]);
        const upload = (bytes, name) => send('POST', '/api/cms/upload', { name, data: bytes.toString('base64') });
        assert.strictEqual((await call('POST', '/api/cms/upload', { body: { data: png.toString('base64') } })).status, 401);
        assert.strictEqual((await upload(Buffer.from('<svg onload="x"/>'), 'a.png')).status, 415);
        assert.strictEqual((await upload(Buffer.alloc(0), 'a.png')).status, 400);
        assert.strictEqual((await upload(Buffer.concat([png, Buffer.alloc(200 * 1024)]), 'a.png')).status, 413);
        process.env.LIBRARY_TOTAL_MB = '0';
        assert.strictEqual((await upload(png, 'a.png')).status, 507);
        delete process.env.LIBRARY_TOTAL_MB;

        const { status, data: made } = await upload(png, '../ನನ್ನ ಚಿತ್ರ.png');
        assert.strictEqual(status, 201);
        assert.strictEqual(made.filename, '.. ನನ್ನ ಚಿತ್ರ.png');
        const seen = await call('GET', made.url);
        assert.strictEqual(seen.status, 200);
        assert.strictEqual(seen.headers['content-type'], 'image/png');
        assert.match(seen.headers['cache-control'], /^public/);
        assert.ok(Buffer.from(seen.data.data).equals(png));
        assert.strictEqual((await call('GET', '/api/cms/images/nothing.png')).status, 404);

        const names = (reply) => reply.data.images.filter((i) => i.folder === 'uploads').length;
        assert.strictEqual(names(await call('GET', '/api/cms/upload?folder=uploads')), 0, 'only the admin sees the list');
        assert.strictEqual(names(await send('GET', '/api/cms/upload?folder=uploads')), 1);
        assert.strictEqual((await tool('list_cms_images', { search: 'ಚಿತ್ರ' }))[0].url, made.url);
        assert.ok((await tool('list_cms_images')).some((i) => i.folder === 'projects'));

        const { getBackupPage } = require('../services/databaseManager.js');
        const page = await getBackupPage({ name: 'cms_images' });
        assert.strictEqual(page.docs.length, 1);
        assert.ok(JSON.stringify(page).length < 4 * 1024 * 1024, 'a backup page fits in one response');

        // A replaced picture goes only once nothing shows it
        const unused = `/api/cms/upload?id=${made.id}&unused=1`;
        await tool('update_cms_content', { type: 'photography', data: [{ filename: made.url }] });
        assert.strictEqual((await send('DELETE', unused)).status, 409);
        await tool('update_cms_content', { type: 'photography', data: [] });
        assert.strictEqual((await send('DELETE', unused)).status, 200);
        const { data: second } = await upload(png, 'b.png');
        made.id = second.id;
        made.url = second.url;

        assert.strictEqual((await call('DELETE', `/api/cms/upload?id=${made.id}`)).status, 401);
        assert.strictEqual((await send('DELETE', `/api/cms/upload?id=${made.id}`)).status, 200);
        assert.strictEqual((await call('GET', made.url)).status, 404);
    });

    await test('site pages: admin pages only for admins, external posts left out', async () => {
        await tool('update_cms_content', { type: 'blog', data: [
            { slug: 'local-post', title: 'Local' },
            { slug: 'sub-post', title: 'Sub', externalUrl: 'https://example.substack.com/p/x', source: 'substack' },
        ] });
        const pages = await tool('list_site_pages');
        const paths = pages.map((p) => p.path);
        assert.ok(paths.includes('/blog/local-post'));
        assert.ok(!paths.includes('/blog/sub-post'));
        assert.ok(pages.some((p) => p.url === 'https://admin.prajwalmreddy.com/notes' && p.admin));
        assert.ok(!(await tool('list_site_pages', { includeAdmin: false })).some((p) => p.admin));
        const pub = await call('GET', '/api/site/pages');
        assert.strictEqual(pub.status, 200);
        assert.ok(!pub.data.pages.some((p) => p.admin));
        const signedIn = await call('GET', '/api/site/pages', { headers: session });
        assert.ok(signedIn.data.pages.some((p) => p.admin));
        const xml = await call('GET', '/api/sitemap.xml');
        assert.match(xml.data, /<loc>https:\/\/www\.prajwalmreddy\.com\/blog\/local-post<\/loc>/);
        assert.doesNotMatch(xml.data, /admin/);
    });

    // ----- Resources and prompts -----
    await test('resources and prompts all work', async () => {
        const { resources } = await rpc('resources/list', {});
        for (const r of resources) {
            const { contents } = await rpc('resources/read', { uri: r.uri });
            assert.ok(contents[0].text.length > 0, r.uri);
        }
        const briefing = await rpc('prompts/get', { name: 'daily_briefing', arguments: {} });
        assert.ok(briefing.messages[0].content.text.includes('Water plants'));
        const prep = await rpc('prompts/get', { name: 'contact_prep', arguments: { contactName: 'Asha' } });
        assert.ok(prep.messages[0].content.text.includes('internships'));
        const missing = await call('POST', '/api/mcp', { headers: session, body: { jsonrpc: '2.0', id: 5, method: 'prompts/get', params: { name: 'contact_prep' } } });
        assert.match(missing.data.error.message, /contactName/);
    });

    // ----- Local stdio server -----
    await test('local stdio server offers the same tools and runs them', async () => {
        const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
        const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
        const transport = new StdioClientTransport({
            command: process.execPath,
            args: [path.join(root, 'mcp', 'server.mjs')],
            env: { ...process.env, MONGODB_DB: TEST_DB },
            stderr: 'ignore',
        });
        const client = new Client({ name: 'selftest', version: '1.0.0' });
        await client.connect(transport);
        try {
            const local = (await client.listTools()).tools.map((t) => t.name).sort();
            const remote = (await rpc('tools/list', {})).tools.map((t) => t.name).sort();
            assert.deepStrictEqual(local, remote);
            const result = await client.callTool({ name: 'list_todos', arguments: {} });
            assert.ok(!result.isError, result.content[0].text);
            assert.ok(JSON.parse(result.content[0].text).total >= 1);
            assert.strictEqual((await client.listPrompts()).prompts.length, 2);
        } finally {
            await client.close();
        }
    });
} finally {
    await db.dropDatabase();
    await global.__mongoState?.cachedClient?.close();
}

console.log(`\n${passed} passed${process.exitCode ? ', some failed' : ''}`);
