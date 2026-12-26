import test from 'node:test';
import assert from 'node:assert/strict';
import { validateOperation } from '../src/operations.mjs';
import { createOperations, readPageState } from '../extension/operations.js';
import { readDashboard } from '../extension/dashboard.js';

const HOME = 'https://notebook.google.com/';
const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', NEW = '33333333-3333-4333-8333-333333333333';

// A stand-in for Chrome and the dashboard. `behaviour` overrides page actions.
function chromeWith({ tabs, books, behaviour = {}, page: state = { age: 1000, busy: false }, server = null }) {
  const acted = [], opened = []; let reloads = 0;
  const api = {
    query: async () => tabs,
    get: async id => tabs.find(t => t.id === id),
    update: async (id, change) => Object.assign(tabs.find(t => t.id === id), change),
    // Reloading shows what the server really holds.
    reload: async () => { reloads++; state.age = 10; if (server) books.splice(0, books.length, ...server); },
    create: async ({ url, active }) => { const tab = { id: 99, url, active, status: 'complete' }; opened.push(url); tabs.push(tab); return tab; },
  };
  const page = {
    create: () => { books.unshift({ id: NEW, title: 'Untitled notebook' }); tabs[0].url = `${HOME}notebook/${NEW}`; },
    rename: ({ id, title }) => { books.find(b => b.id === id).title = title; },
    delete: ({ id }) => { books.splice(books.findIndex(b => b.id === id), 1); },
    ...behaviour,
  };
  const scripting = { executeScript: async ({ func, args }) => {
    if (func === readDashboard) return [{ result: { items: books.map(b => ({ ...b })), coverage: 'visible-dom-only' } }];
    if (func === readPageState) return [{ result: { ...state } }];
    acted.push(args[0]);
    return [{ result: page[args[0]](args[1]) ?? { ok: true } }];
  } };
  return { acted, opened, reloads: () => reloads, ops: createOperations({ tabs: api, scripting, sleep: async () => {} }) };
}
const home = (extra = {}) => ({ id: 1, url: HOME, active: true, status: 'complete', ...extra });
const two = () => [{ id: A, title: 'Alpha' }, { id: B, title: 'Beta' }];

test('delete refuses unless the title matches that exact notebook', async () => {
  const books = two(); const { ops, acted } = chromeWith({ tabs: [home()], books });
  await assert.rejects(ops.delete_notebook({ id: A, confirmTitle: 'Beta' }), /does not match/);
  await assert.rejects(ops.delete_notebook({ id: A, confirmTitle: 'alpha' }), /does not match/);
  await assert.rejects(ops.delete_notebook({ id: A }), /exact current title/);
  await assert.rejects(ops.delete_notebook({ id: NEW, confirmTitle: 'Alpha' }), /not visible/);
  assert.deepEqual(acted, []); assert.equal(books.length, 2);
  assert.deepEqual(await ops.delete_notebook({ id: A, confirmTitle: 'Alpha' }), { id: A, title: 'Alpha', deleted: true });
  assert.deepEqual(books, [{ id: B, title: 'Beta' }]);
});
test('delete is not reported as done while the notebook is still listed', async () => {
  const { ops } = chromeWith({ tabs: [home()], books: two(), behaviour: { delete: () => ({ ok: true }) } });
  await assert.rejects(ops.delete_notebook({ id: A, confirmTitle: 'Alpha' }), /still listed.*before trying again/);
});
test('rename confirms the new title and reports the old one', async () => {
  const { ops } = chromeWith({ tabs: [home({ active: false })], books: two() });
  assert.deepEqual(await ops.rename_notebook({ id: B, title: ' Gamma  ray ' }), { id: B, title: 'Gamma ray', previousTitle: 'Beta' });
});
test('create titles the notebook, and keeps its ID if titling fails', async () => {
  const good = chromeWith({ tabs: [home()], books: two() });
  assert.deepEqual(await good.ops.create_notebook({ title: 'Fresh' }), { id: NEW, created: true, url: `${HOME}notebook/${NEW}`, title: 'Fresh' });
  const bad = chromeWith({ tabs: [home()], books: two(), behaviour: { rename: () => ({ ok: false, submitted: false, error: 'No menu.' }) } });
  const result = await bad.ops.create_notebook({ title: 'Fresh' });
  assert.equal(result.id, NEW); assert.match(result.warning, /do not create it again/);
  assert.equal(bad.acted.filter(a => a === 'create').length, 1);
});
test('writes never guess between dashboards, which may be different accounts', async () => {
  const { ops, acted } = chromeWith({ tabs: [home(), home({ id: 2, url: `${HOME}u/1/` })], books: two() });
  await assert.rejects(ops.create_notebook({ title: 'X' }), /Several notebook dashboards/);
  assert.deepEqual(acted, []);
});
test('listing opens the dashboard when needed, but the popup never does', async () => {
  const { ops, opened } = chromeWith({ tabs: [], books: two() });
  await assert.rejects(ops.list_notebooks({ limit: 5 }, { openIfMissing: false }), /Open your Gemini Notebook dashboard/);
  assert.deepEqual(opened, []);
  assert.equal((await ops.list_notebooks({ limit: 5 })).items.length, 2);
  assert.deepEqual(opened, [HOME]);
});
test('server-side validation blocks unknown, malformed and read-only requests', () => {
  assert.deepEqual(validateOperation('list_notebooks'), { limit: 100 });
  assert.throws(() => validateOperation('constructor', {}), /disallowed/);
  assert.throws(() => validateOperation('create_notebook', { title: ' ' }), /title/);
  assert.throws(() => validateOperation('create_notebook', { title: 'a\nb' }), /title/);
  assert.throws(() => validateOperation('delete_notebook', { id: A }), /confirm_title/);
  assert.throws(() => validateOperation('delete_notebook', { id: '../x', confirmTitle: 'A' }), /ID/);
  assert.throws(() => validateOperation('rename_notebook', { id: A, title: 'x', extra: 1 }), /Invalid arguments/);
  assert.throws(() => validateOperation('delete_notebook', { id: A, confirmTitle: 'A' }, { readOnly: true }), /read-only/);
});
test('an old dashboard is reloaded before it is trusted, unless someone is using it', async () => {
  const stale = chromeWith({ tabs: [home()], books: [{ id: A, title: 'Alpha' }], server: two(), page: { age: 600000, busy: false } });
  assert.equal((await stale.ops.list_notebooks({ limit: 50 })).items.length, 2);
  assert.equal(stale.reloads(), 1);
  const busy = chromeWith({ tabs: [home()], books: [{ id: A, title: 'Alpha' }], server: two(), page: { age: 600000, busy: true } });
  assert.equal((await busy.ops.list_notebooks({ limit: 50 })).items.length, 1);
  assert.equal(busy.reloads(), 0);
});
