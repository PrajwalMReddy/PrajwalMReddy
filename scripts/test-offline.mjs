// Working without internet (src/utils/offline.js), against a small stand-in for the site's API.
import assert from 'node:assert';
import { createLock, createOffline } from '../src/utils/offline.js';

let passed = 0;
let failed = 0;
const test = async (name, run) => {
    try {
        await run();
        passed += 1;
    } catch (error) {
        failed += 1;
        console.log(`  FAIL ${name}\n${error.stack}`);
    }
};
const clone = (value) => (value === undefined ? undefined : structuredClone(value));
const id = (n) => String(n).padStart(24, '0');

function setUp() {
    let time = Date.parse('2026-12-25T06:00:00Z');
    const now = () => (time += 5);
    const site = {
        up: true, loseAnswer: false, status: null, log: [],
        data: {
            '/api/todos': [], '/api/notes': [], '/api/budget/expenses': [], '/api/networking/people': [],
            '/api/networking/interactions': [], '/api/library': [], '/api/reminders': [], '/api/notifications/read': [],
        },
    };
    const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
    const request = async (address, { method = 'GET', body, headers = {} } = {}) => {
        await Promise.resolve();
        if (!site.up) throw new TypeError('Failed to fetch');
        const url = new URL(address, 'https://x');
        if (method !== 'GET') site.log.push(`${method} ${url.pathname}`);
        if (method !== 'GET' && site.status) return reply({ error: 'no' }, site.status);
        const answer = (() => {
            if (url.pathname === '/api/auth/session') return reply({ authenticated: true });
            if (url.pathname.startsWith('/api/auth')) return reply({});
            const itemId = (url.pathname.match(/[a-f0-9]{24}$/) || [])[0];
            const path = itemId ? url.pathname.slice(0, -25) : url.pathname;
            const items = site.data[path];
            if (!items) return reply({ error: 'none' }, 404);
            const sent = body && JSON.parse(body);
            const at = new Date(now()).toISOString();
            if (path === '/api/notifications/read' && method === 'PUT') {
                if (!items.includes(sent.key)) items.push(sent.key);
                return reply(sent);
            }
            if (method === 'GET') return reply(path === '/api/networking/people' ? { people: items, stats: { total: items.length } } : items);
            if (method === 'POST') {
                const again = items.find((item) => item.id === headers['X-Item-Id']);
                if (again) return reply(again, 201);
                if (sent.title === 'bad') return reply({ error: 'bad' }, 400);
                const item = { ...sent, id: headers['X-Item-Id'], createdAt: at, updatedAt: at };
                items.push(item);
                return reply(item, 201);
            }
            const item = items.find((one) => one.id === itemId);
            if (!item) return reply({ error: 'gone' }, 404);
            if (method === 'DELETE') {
                items.splice(items.indexOf(item), 1);
                return reply({ id: itemId });
            }
            Object.assign(item, sent, { updatedAt: at });
            return reply(path === '/api/networking/people' ? { person: item, interactions: [] } : item);
        })();
        if (site.loseAnswer && method !== 'GET') {
            site.loseAnswer = false;
            site.up = false;
            throw new TypeError('Connection lost');
        }
        return answer;
    };
    const kept = new Map();
    const store = {
        get: async (key) => clone(kept.get(key)),
        set: async (key, value) => { kept.set(key, clone(value)); },
        remove: async (key) => { kept.delete(key); },
        entries: async (prefix) => [...kept].filter(([key]) => key.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).map(clone),
    };
    const events = [];
    const start = () => createOffline({
        request, store, lock: createLock(), now, copyTitle: (title) => `${title} (copy)`, onChange: (done) => done && events.push(done),
    });
    let app = start();
    const call = async (method, path, body) => {
        const res = await app.handle(path, { method, credentials: 'include', ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) });
        return { status: res.status, data: await res.json() };
    };
    return {
        site, events, kept, call,
        get: async (path) => (await call('GET', path)).data,
        restart: () => { app = start(); },
        status: () => app.status(),
        online: async () => { site.up = true; await app.retry(); },
        app: () => app,
    };
}

await test('the last data is shown, also after a restart, and nothing else pretends to work', async () => {
    const { site, get, call, restart, status } = setUp();
    site.data['/api/todos'].push({ id: id(1), title: 'One', order: 1, updatedAt: 'a' });
    await get('/api/todos');
    assert.deepStrictEqual(await get('/api/auth/session'), { authenticated: true });
    site.up = false;
    restart();
    assert.strictEqual((await get('/api/todos'))[0].title, 'One');
    assert.deepStrictEqual(await get('/api/auth/session'), { authenticated: true });
    assert.strictEqual((await status()).offline, true);
    await assert.rejects(get('/api/notes'), TypeError);
    await assert.rejects(call('POST', '/api/cms/content', { a: 1 }), TypeError);
    await assert.rejects(call('POST', '/api/library', { name: 'a.pdf', size: 3 }), TypeError);
});

await test('items created, changed and deleted without internet are uploaded in order with the same ids', async () => {
    const { site, get, call, online, status, events, restart } = setUp();
    site.data['/api/todos'].push({ id: id(1), title: 'Old', completed: false, order: 4, updatedAt: 'a' }, { id: id(2), title: 'Gone', order: 5, updatedAt: 'a' });
    await get('/api/todos');
    site.up = false;
    const made = await call('POST', '/api/todos', { title: 'New', dueDate: '2026-12-31T00:00:00.000Z' });
    assert.deepStrictEqual([made.status, made.data.order, made.data.dueDate, made.data.priority], [201, 6, '2026-12-31', 'medium']);
    await call('PUT', `/api/todos/${made.data.id}`, { title: 'Newer' });
    const done = await call('PUT', `/api/todos/${id(1)}`, { completed: true });
    assert.ok(done.data.completed && done.data.completedAt && done.data.title === 'Old');
    await call('DELETE', `/api/todos/${id(2)}`);
    restart();
    assert.deepStrictEqual((await get('/api/todos')).map((t) => t.title), ['Old', 'Newer']);
    assert.strictEqual((await status()).waiting, 4);
    await online();
    assert.deepStrictEqual(site.log, ['POST /api/todos', `PUT /api/todos/${made.data.id}`, `PUT /api/todos/${id(1)}`, `DELETE /api/todos/${id(2)}`]);
    assert.deepStrictEqual(site.data['/api/todos'].map((t) => [t.id, t.title, !!t.completed]), [[id(1), 'Old', true], [made.data.id, 'Newer', false]]);
    assert.deepStrictEqual([(await status()).waiting, events], [0, [{ uploaded: 4, copies: [], refused: 0 }]]);
});

await test('a lost answer never saves anything twice', async () => {
    const { site, get, call, online } = setUp();
    await get('/api/notes');
    site.loseAnswer = true; // the first one arrives, but the app never hears of it
    const { data } = await call('POST', '/api/notes', { title: 'Once', content: 'x' });
    assert.strictEqual((await get('/api/notes')).length, 1);
    await online();
    assert.deepStrictEqual(site.data['/api/notes'].map((n) => n.id), [data.id]);
    site.loseAnswer = true;
    await call('PUT', `/api/notes/${data.id}`, { title: 'Once', content: 'y' });
    await online();
    assert.deepStrictEqual(site.data['/api/notes'].map((n) => n.content), ['y'], 'its own change is not a clash');
});

await test('fields changed elsewhere survive, and only a clash in writing keeps two notes', async () => {
    const { site, get, call, online, events } = setUp();
    const notes = site.data['/api/notes'];
    notes.push(...[1, 2].map((n) => ({ id: id(n), title: `N${n}`, content: 'start', folder: '', pinned: false, updatedAt: 'a' })));
    site.data['/api/todos'].push({ id: id(3), title: 'T', priority: 'low', description: '', order: 1, updatedAt: 'a' });
    await get('/api/notes');
    await get('/api/todos');
    site.up = false;
    await call('PUT', `/api/notes/${id(1)}`, { title: 'N1', content: 'mine', folder: '' });
    await call('PUT', `/api/notes/${id(2)}`, { title: 'N2', content: 'mine', folder: '' });
    await call('PUT', `/api/todos/${id(3)}`, { title: 'T', priority: 'high', description: '' });
    Object.assign(notes[0], { content: 'theirs', updatedAt: 'b' });
    Object.assign(notes[1], { folder: 'Work', updatedAt: 'b' });
    Object.assign(site.data['/api/todos'][0], { description: 'theirs', updatedAt: 'b' });
    await online();
    assert.deepStrictEqual(notes.map((n) => [n.title, n.content, n.folder]), [['N1', 'theirs', ''], ['N2', 'mine', 'Work'], ['N1 (copy)', 'mine', '']]);
    assert.deepStrictEqual([site.data['/api/todos'][0].priority, site.data['/api/todos'][0].description], ['high', 'theirs']);
    assert.deepStrictEqual(events[0].copies.map(({ from, title }) => [from, title]), [[id(1), 'N1 (copy)']]);
    // The page still open on the first note goes on with its own copy
    const { data } = await call('PUT', `/api/notes/${id(1)}`, { title: 'N1 (copy)', content: 'mine 2' });
    assert.strictEqual(data.id, notes[2].id);
    assert.deepStrictEqual(notes.map((n) => n.content), ['theirs', 'mine', 'mine 2']);
});

await test('a note deleted elsewhere is saved again; a task deleted elsewhere is reported', async () => {
    const { site, get, call, online, status, app } = setUp();
    site.data['/api/notes'].push({ id: id(1), title: 'N', content: 'a', updatedAt: 'a' });
    site.data['/api/todos'].push({ id: id(2), title: 'T', order: 1, updatedAt: 'a' });
    await get('/api/notes');
    await get('/api/todos');
    site.up = false;
    await call('PUT', `/api/notes/${id(1)}`, { content: 'mine' });
    await call('PUT', `/api/todos/${id(2)}`, { title: 'T2' });
    await call('POST', '/api/todos', { title: 'After' });
    site.data['/api/notes'].length = 0;
    site.data['/api/todos'].length = 0;
    await online();
    assert.deepStrictEqual(site.data['/api/notes'].map((n) => [n.title, n.content]), [['N', 'mine']]);
    assert.deepStrictEqual(site.data['/api/todos'].map((t) => t.title), ['After'], 'one refusal does not hold up the rest');
    const { refused, waiting } = await status();
    assert.deepStrictEqual([waiting, refused.map((op) => op.name)], [0, ['T2']]);
    await app().discardRefused();
    assert.strictEqual((await status()).refused.length, 0);
});

await test('signed out or a failing server: everything stays until it works', async () => {
    const { site, get, call, online, status, app } = setUp();
    await get('/api/reminders');
    site.up = false;
    await call('POST', '/api/reminders', { title: 'R', date: '2027-01-01' });
    for (const code of [401, 500]) {
        site.status = code;
        await online();
        assert.strictEqual((await status()).waiting, 1, String(code));
        assert.strictEqual((await get('/api/reminders')).length, 1, 'still shown');
    }
    for (let i = 0; i < 15; i++) await app().retry();
    assert.deepStrictEqual([(await status()).waiting, (await status()).refused.length], [0, 1], 'one that always fails stops being tried');
    site.status = null;
    await app().retryRefused();
    assert.strictEqual(site.data['/api/reminders'].length, 1);
});

await test('a change saved while an earlier one is being sent is not lost', async () => {
    const { site, get, call, online, status, kept } = setUp();
    site.data['/api/notes'].push({ id: id(1), title: 'N', content: 'a', updatedAt: 'a' });
    await get('/api/notes');
    site.up = false;
    for (const content of ['b', 'c']) await call('PUT', `/api/notes/${id(1)}`, { content });
    assert.strictEqual([...kept.keys()].filter((key) => key.startsWith('op:')).length, 1, 'saves of one note are joined');
    const upload = online();
    await call('PUT', `/api/notes/${id(1)}`, { content: 'd' });
    await upload;
    await online();
    assert.deepStrictEqual([site.data['/api/notes'].map((n) => n.content), (await status()).waiting], [['d'], 0]);
});

await test('contacts, their history, notifications, expenses and the Library', async () => {
    const { site, get, call, online, status } = setUp();
    site.data['/api/networking/people'].push({ id: id(1), name: 'A', followUpNotes: '', updatedAt: 'a' }, { id: id(2), name: 'B', updatedAt: 'a' });
    site.data['/api/networking/interactions'].push({ id: id(5), personId: id(2), date: '2026-01-01', summary: 'b' });
    site.data['/api/library'].push({ id: id(6), url: 'https://a.org/x', name: 'X', source: 'link' });
    for (const path of ['/api/networking/people', '/api/networking/interactions?limit=100', '/api/library', '/api/budget/expenses', '/api/notifications/read']) await get(path);
    site.up = false;
    await call('POST', '/api/networking/interactions', { personId: id(1), date: '2026-12-25', summary: 'met' });
    const changed = await call('PUT', `/api/networking/people/${id(1)}`, { role: 'Friend' });
    assert.deepStrictEqual([changed.data.person.role, changed.data.interactions.map((i) => i.summary)], ['Friend', ['met']]);
    assert.deepStrictEqual((await get(`/api/networking/interactions?personId=${id(2)}`)).map((i) => i.summary), ['b']);
    const { people, stats } = await get('/api/networking/people');
    assert.deepStrictEqual([people[0].lastInteractionAt.slice(0, 10), stats.total], ['2026-12-25', 2]);
    await call('PUT', '/api/notifications/read', { key: 'k', read: true });
    assert.deepStrictEqual(await get('/api/notifications/read'), ['k']);
    const cost = await call('POST', '/api/budget/expenses', { date: '2026-12-25', item: 'Tea', category: 'Food', cost: '20' });
    assert.deepStrictEqual([cost.data.date, cost.data.cost], ['2026-12-25T00:00:00.000Z', 20]);
    assert.strictEqual((await call('POST', '/api/library', { url: 'a.org/x?utm_source=q' })).data.existed, true);
    const link = await call('POST', '/api/library', { url: 'www.b.org/p' });
    assert.deepStrictEqual([link.status, link.data.url, link.data.name, link.data.site], [201, 'https://www.b.org/p', 'b.org/p', 'b.org']);
    assert.strictEqual((await call('POST', '/api/library', { url: 'nonsense' })).status, 400);
    assert.strictEqual((await status()).waiting, 5);
    await online();
    assert.strictEqual((await status()).waiting, 0);
    assert.deepStrictEqual([site.data['/api/library'].length, site.data['/api/notifications/read'], site.data['/api/budget/expenses'].length], [2, ['k'], 1]);
});

await test('voice memos recorded without internet play and are uploaded', async () => {
    const { site, call, get, online, status } = setUp();
    site.data['/api/notes/media'] = [];
    site.up = false;
    const { data } = await call('POST', '/api/notes/media', { noteId: '', mime: 'audio/webm', data: 'AAAA', duration: 2 });
    assert.strictEqual((await get(`/api/notes/media/${data.id}`)).data, 'AAAA');
    await online();
    assert.deepStrictEqual([site.data['/api/notes/media'][0].id, (await status()).waiting], [data.id, 0]);
});

await test('changes made online are there when the internet goes; signing out removes what is kept', async () => {
    const { site, get, call, kept } = setUp();
    await get('/api/auth/session');
    await get('/api/notes');
    const { data } = await call('POST', '/api/notes', { title: 'Online', content: '' });
    await call('PUT', '/api/notifications/read', { key: 'z' });
    site.up = false;
    assert.deepStrictEqual((await get('/api/notes')).map((n) => n.id), [data.id]);
    site.up = true;
    await new Promise((resolve) => { setTimeout(resolve, 5); });
    const fresh = setUp();
    await fresh.get('/api/auth/session');
    await fresh.get('/api/notes');
    await fresh.call('POST', '/api/auth/logout');
    assert.deepStrictEqual([...fresh.kept.keys()], []);
    assert.ok(kept.size);
});

console.log(`offline: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
