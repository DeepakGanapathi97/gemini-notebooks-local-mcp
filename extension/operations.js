import { readDashboard } from './dashboard.js';
import { runPageAction } from './page-actions.js';

const HOSTS = new Set(['notebook.google.com', 'notebooklm.google.com']);
const HOME = 'https://notebook.google.com/';
const PATTERNS = ['https://notebook.google.com/*', 'https://notebooklm.google.com/*'];
const ID = /^[A-Za-z0-9_-]{10,128}$/;
const CREATED = /\/notebook\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})(?:\/|$)/i;
const CHECK_FIRST = 'It may still have gone through: list notebooks before trying again.';

export const isDashboard = raw => {
  try { const u = new URL(raw); return u.protocol === 'https:' && HOSTS.has(u.hostname) && /^\/(?:u\/\d+\/?)?(?:home\/?)?$/.test(u.pathname); }
  catch { return false; }
};
// Matches how readDashboard normalises titles, so the two can be compared.
export const cleanTitle = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

function validId(id) { if (!ID.test(id || '')) throw new Error('Invalid notebook ID.'); return id; }
function validTitle(value) {
  const title = cleanTitle(value);
  if (!title || title.length > 200) throw new Error('Title must be 1–200 characters.');
  return title;
}

// Runs in the page: how long ago it loaded, and whether someone is using it.
export function readPageState() {
  const shown = el => el.getClientRects().length > 0;
  return { age: performance.now(), busy: [...document.querySelectorAll('mat-dialog-container,[role="dialog"],[role="menu"]')].some(shown) };
}
const MAX_AGE_MS = 30_000;

export function createOperations({ tabs, scripting, sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  async function until(probe, ms, step = 300) {
    for (let waited = 0; ; waited += step) {
      const value = await probe();
      if (value) return value;
      if (waited >= ms) return null;
      await sleep(step);
    }
  }
  const read = async (tabId, limit) => {
    const [{ result } = {}] = await scripting.executeScript({ target: { tabId }, func: readDashboard, args: [limit] });
    if (!result) throw new Error('Dashboard could not be read.');
    return result;
  };
  const act = async (tabId, action, params = {}) => {
    const [{ result } = {}] = await scripting.executeScript({ target: { tabId }, func: runPageAction, args: [action, params] });
    if (!result) throw new Error(`The page stopped responding. ${CHECK_FIRST}`);
    if (!result.ok) throw new Error(result.submitted ? `${result.error} ${CHECK_FIRST}` : result.error);
  };

  // The browser decides the Google account. With several dashboards open the
  // person must choose, because each tab may be signed in to another account.
  async function pickDashboard({ write = false, openIfMissing = true } = {}) {
    const all = await tabs.query({ url: PATTERNS });
    const dashboards = all.filter(t => isDashboard(t.url) && Number.isInteger(t.id));
    const active = dashboards.filter(t => t.active);
    if (dashboards.length === 1) return dashboards[0];
    if (active.length === 1 || (active.length > 1 && !write)) return active[0];
    if (dashboards.length > 1) throw new Error('Several notebook dashboards are open. Select the intended one, or close the others. No account is chosen automatically.');
    if (all.length) throw new Error('Open the Gemini Notebook home page (the notebook list) first.');
    if (!openIfMissing) throw new Error('Open your Gemini Notebook dashboard in Chrome, then choose Refresh.');
    // Nothing is open: use whichever account this browser is signed in to.
    const opened = await tabs.create({ url: HOME, active: false });
    const ready = await until(async () => {
      const tab = await tabs.get(opened.id);
      return tab.status === 'complete' ? tab : null;
    }, 15000);
    if (!ready || !isDashboard(ready.url)) throw new Error('Sign in to https://notebook.google.com in this Chrome profile, then try again.');
    return ready;
  }
  // Cards render a moment after the page itself has loaded, so wait until two
  // reads in a row agree.
  const loaded = (tabId, limit = 500) => {
    let previous = 0;
    return until(async () => {
      const result = await read(tabId, limit).catch(() => null);
      const count = result?.items.length || 0, steady = count > 0 && count === previous;
      previous = count;
      return steady ? result : null;
    }, 8000);
  };
  const pageState = async tabId => (await scripting.executeScript({ target: { tabId }, func: readPageState }))[0]?.result;
  // An open dashboard does not notice changes made elsewhere, so reload one
  // that has been open for a while, unless a menu or dialog is in use.
  async function refresh(tabId) {
    const before = await pageState(tabId);
    if (!before || before.busy || before.age < MAX_AGE_MS) return;
    await tabs.reload(tabId);
    const fresh = await until(async () => {
      if ((await tabs.get(tabId)).status !== 'complete') return false;
      const now = await pageState(tabId).catch(() => null);
      return !!now && now.age < before.age;
    }, 15000);
    if (!fresh) throw new Error('The dashboard did not finish reloading.');
  }

  async function list({ limit }, { openIfMissing = true } = {}) {
    const tab = await pickDashboard({ openIfMissing });
    if (openIfMissing) await refresh(tab.id);
    const result = await loaded(tab.id, limit) || await read(tab.id, limit);
    return { ...result, origin: new URL(tab.url).origin };
  }
  // Angular pauses animations in hidden tabs, so writes bring the tab forward.
  async function dashboardForWrite() {
    const tab = await pickDashboard({ write: true });
    if (!tab.active) await tabs.update(tab.id, { active: true });
    return tab;
  }
  async function find(tabId, id) {
    await refresh(tabId);
    const result = await loaded(tabId);
    const item = result?.items.find(entry => entry.id === id);
    if (!item) throw new Error('That notebook is not visible on the dashboard, so nothing was changed.');
    return item;
  }
  async function renameOn(tabId, id, title) {
    await act(tabId, 'rename', { id, title });
    const done = await until(async () => (await read(tabId, 500)).items.find(x => x.id === id && cleanTitle(x.title) === title), 8000);
    if (!done) throw new Error(`The new title was not confirmed on the dashboard. ${CHECK_FIRST}`);
  }

  async function create(params) {
    const title = validTitle(params.title);
    const tab = await dashboardForWrite();
    const home = tab.url;
    await act(tab.id, 'create');
    const id = await until(async () => (await tabs.get(tab.id)).url?.match(CREATED)?.[1], 20000);
    if (!id) throw new Error(`Google did not open the new notebook in time. ${CHECK_FIRST}`);
    // From here the notebook exists, so failures report it instead of hiding it.
    const created = { id, created: true, url: `${new URL(home).origin}/notebook/${id}` };
    try {
      await tabs.update(tab.id, { url: home });
      const listed = await until(async () => {
        const now = await tabs.get(tab.id);
        if (now.status !== 'complete' || !isDashboard(now.url)) return null;
        return (await read(tab.id, 500).catch(() => null))?.items.some(x => x.id === id);
      }, 20000);
      if (!listed) throw new Error('The new notebook did not appear on the dashboard.');
      await renameOn(tab.id, id, title);
      return { ...created, title };
    } catch (error) {
      return { ...created, title: null, warning: `Created, but not titled: ${error.message} Use rename_notebook with this ID; do not create it again.` };
    }
  }
  async function rename(params) {
    const id = validId(params.id), title = validTitle(params.title);
    const tab = await dashboardForWrite();
    const before = await find(tab.id, id);
    if (cleanTitle(before.title) !== title) await renameOn(tab.id, id, title);
    return { id, title, previousTitle: before.title };
  }
  async function remove(params) {
    const id = validId(params.id), expected = cleanTitle(params.confirmTitle);
    if (!expected) throw new Error('The exact current title is required to delete a notebook.');
    const tab = await dashboardForWrite();
    const item = await find(tab.id, id);
    if (cleanTitle(item.title) !== expected) throw new Error('The title does not match that notebook ID, so nothing was deleted.');
    await act(tab.id, 'delete', { id });
    const gone = await until(async () => !(await read(tab.id, 500)).items.some(x => x.id === id), 8000);
    if (!gone) throw new Error(`The notebook is still listed. ${CHECK_FIRST}`);
    return { id, title: item.title, deleted: true };
  }
  return { list_notebooks: list, create_notebook: create, rename_notebook: rename, delete_notebook: remove };
}
