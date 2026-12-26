import { readDashboard } from './dashboard.js';
let controller = null;
let paired = false;
let connecting = false;
let generation = 0;

const hosts = new Set(['notebook.google.com', 'notebooklm.google.com']);
const isDashboard = raw => {
  try { const u = new URL(raw); return u.protocol === 'https:' && hosts.has(u.hostname) && /^\/(?:u\/\d+\/?)?(?:home\/?)?$/.test(u.pathname); }
  catch { return false; }
};

async function listNotebooks(params) {
  const tabs = await chrome.tabs.query({ url: ['https://notebook.google.com/*', 'https://notebooklm.google.com/*'] });
  const dashboards = tabs.filter(t => isDashboard(t.url) && Number.isInteger(t.id));
  const active = dashboards.find(t => t.active);
  if (!active && dashboards.length !== 1) throw new Error('Open or select the desired NotebookLM home/dashboard tab first. No account is chosen automatically.');
  const tab = active || dashboards[0];
  const [{ result } = {}] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readDashboard, args: [params.limit] });
  if (!result) throw new Error('Dashboard could not be read.');
  return { ...result, origin: new URL(tab.url).origin };
}

function closeConnection() {
  generation += 1;
  paired = false; connecting = false;
  controller?.abort(); controller = null;
}
async function connect() {
  if (controller || connecting) return;
  connecting = true;
  const current = ++generation;
  const { pairingKey, port, clientId } = await chrome.storage.local.get(['pairingKey', 'port', 'clientId']);
  if (current !== generation) return;
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(pairingKey || '') || !/^[a-f0-9-]{36}$/i.test(clientId || '') || !Number.isInteger(port) || port < 1024 || port > 65535) { connecting = false; return; }
  const aborter = new AbortController(); controller = aborter;
  const request = async (path, body) => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${pairingKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, clientId }), signal: AbortSignal.any([aborter.signal, AbortSignal.timeout(20_000)]), credentials: 'omit' });
    if (!res.ok) throw new Error(`Local bridge rejected request (${res.status})`);
    return res.json();
  };
  try {
    while (current === generation && !aborter.signal.aborted) {
      const { request: data } = await request('/browser/poll', {});
      if (current !== generation) break;
      paired = true; connecting = false;
      if (!data || typeof data.id !== 'string') continue;
      const response = { id: data.id };
      try {
        if (data.method !== 'list_notebooks' || !Number.isInteger(data.params?.limit) || data.params.limit < 1 || data.params.limit > 500) throw new Error('Operation is not allowed.');
        response.result = await listNotebooks(data.params); response.ok = true;
      } catch (error) { response.ok = false; response.error = String(error.message).slice(0, 200); }
      if (current === generation) await request('/browser/result', response);
    }
  } catch { /* reconnect via alarm */ }
  finally { if (current === generation) closeConnection(); }
}
chrome.alarms.create('reconnectBridge', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === 'reconnectBridge') void connect(); });
chrome.runtime.onStartup.addListener(() => void connect());
chrome.runtime.onInstalled.addListener(() => void connect());
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('popup.html'))) return false;
  if (message?.type === 'status') { sendResponse({ paired, connecting }); return false; }
  if (message?.type === 'listDashboard') {
    listNotebooks({limit:500}).then(
      result => sendResponse({items:result.items, origin:result.origin, coverage:result.coverage}),
      error => sendResponse({error:String(error.message).slice(0,200)})
    );
    return true;
  }
  if (message?.type === 'verifyDashboard') {
    listNotebooks({ limit: 500 }).then(result => {
      sendResponse({
        count: result.items.length,
        withIds: result.items.filter(item => Boolean(item.id)).length,
        withTitles: result.items.filter(item => Boolean(item.title)).length,
        firstTitle: result.items[0]?.title ?? null,
      });
    }, error => sendResponse({ error: String(error.message).slice(0,200) }));
    return true;
  }
  if (message?.type === 'pair') {
    if (!/^[A-Za-z0-9_-]{40,100}$/.test(message.key || '') || !Number.isInteger(message.port) || message.port < 1024 || message.port > 65535) { sendResponse({ error: 'Invalid pairing configuration.' }); return false; }
    chrome.storage.local.get('clientId').then(({ clientId }) => chrome.storage.local.set({ pairingKey: message.key, port: message.port, clientId: clientId || crypto.randomUUID() })).then(() => { closeConnection(); void connect(); sendResponse({ ok: true }); });
    return true;
  }
  if (message?.type === 'disconnect') {
    chrome.storage.local.remove(['pairingKey', 'port']).then(() => { closeConnection(); sendResponse({ ok: true }); }); return true;
  }
  return false;
});
void connect();
