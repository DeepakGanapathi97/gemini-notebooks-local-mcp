import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { config } from './config.mjs';
import { validateOperation, WRITES } from './operations.mjs';

export const VERSION = '0.3.1';
const EXTENSION_ORIGIN = /^chrome-extension:\/\/[a-p]{32}$/;
const sendJson = (res, status, body) => {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
};
function equal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
async function parseBody(req, max = 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw new Error('Request is too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function startBridge({ token, port = 18741, timeoutMs = 30_000, writeTimeoutMs = 90_000, readOnly = false, pollMs = 12_000, leaseMs = 25_000 }) {
  if (typeof token !== 'string' || token.length < 40) throw new Error('Pairing token is missing.');
  const pending = new Map();
  let origin = null, clientId = null, lastSeen = 0, poll = null, extensionVersion = null;
  // The browser cannot poll while it is carrying out a command.
  const working = () => [...pending.values()].some(job => job.sent);
  const connected = () => !!clientId && (Date.now() - lastSeen < leaseMs || working());
  const failPending = reason => {
    for (const [id, job] of pending) { clearTimeout(job.timer); job.reject(new Error(reason)); pending.delete(id); }
  };
  const closePoll = request => {
    if (!poll) return;
    const entry = poll; poll = null; clearTimeout(entry.timer); sendJson(entry.res, 200, { request });
  };
  function dispatch() {
    if (!poll) return;
    for (const [id, job] of pending) {
      if (job.sent) continue;
      job.sent = true; closePoll({ id, method: job.method, params: job.params }); return;
    }
  }
  function invoke(method, params) {
    return new Promise((resolveCall, reject) => {
      if (!connected()) return reject(new Error('Browser bridge disconnected. Pair and connect the Chrome extension.'));
      if (pending.size >= 8) return reject(new Error('Bridge is busy.'));
      const id = randomUUID();
      const write = WRITES.has(method);
      const timer = setTimeout(() => {
        const sent = pending.get(id)?.sent; pending.delete(id);
        reject(new Error(write && sent ? 'Browser command timed out. It may still have gone through: list notebooks before trying again.' : 'Browser command timed out.'));
      }, write ? writeTimeoutMs : timeoutMs);
      pending.set(id, { resolve: resolveCall, reject, timer, method, params, sent: false });
      dispatch();
    });
  }
  const server = createServer(async (req, res) => {
    const browser = req.url === '/browser/poll' || req.url === '/browser/result';
    const actualPort = server.address().port;
    if (req.headers.host !== `127.0.0.1:${actualPort}`) return sendJson(res, 403, { error: 'Invalid loopback host' });
    if (browser) {
      const presentedOrigin = req.headers.origin;
      if (!EXTENSION_ORIGIN.test(presentedOrigin || '')) return sendJson(res, 403, { error: 'Only a Chrome extension may pair.' });
      res.setHeader('Access-Control-Allow-Origin', presentedOrigin);
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' }); return res.end();
      }
    } else if (req.headers.origin) return sendJson(res, 401, { error: 'Unauthorized' });
    if (!equal(req.headers.authorization, `Bearer ${token}`)) return sendJson(res, 401, { error: 'Unauthorized' });
    if (!browser && req.method === 'GET' && req.url === '/status') return sendJson(res, 200, { connected: connected(), mode: readOnly ? 'read-only' : 'read-write', version: VERSION, extensionVersion });
    if (req.method !== 'POST' || (!browser && req.url !== '/rpc')) return sendJson(res, 404, { error: 'Not found' });
    let body; try { body = await parseBody(req); } catch { return sendJson(res, 400, { error: 'Invalid JSON request' }); }
    if (browser) {
      if (!body || !/^[a-f0-9-]{36}$/i.test(body.clientId || '')) return sendJson(res, 400, { error: 'Invalid browser instance' });
      if (origin && origin !== req.headers.origin) return sendJson(res, 403, { error: 'Different extension origin; restart bridge to pair another extension.' });
      if (clientId && clientId !== body.clientId && connected()) return sendJson(res, 409, { error: 'Another browser instance is paired.' });
      if (req.url === '/browser/poll') {
        if (clientId && clientId !== body.clientId) { closePoll(null); failPending('Browser instance changed.'); }
        origin = req.headers.origin; clientId = body.clientId; lastSeen = Date.now();
        extensionVersion = /^\d+(\.\d+){1,3}$/.test(body.version || '') ? body.version : null;
        closePoll(null);
        const entry = { res, timer: setTimeout(() => { if (poll === entry) closePoll(null); }, pollMs) };
        poll = entry;
        res.on('close', () => { clearTimeout(entry.timer); if (poll === entry) poll = null; });
        dispatch(); return;
      }
      if (clientId !== body.clientId || origin !== req.headers.origin) return sendJson(res, 403, { error: 'Browser is not paired.' });
      lastSeen = Date.now();
      const job = pending.get(body.id);
      if (!job?.sent) return sendJson(res, 404, { error: 'Expired or unknown request.' });
      clearTimeout(job.timer); pending.delete(body.id);
      if (body.ok === true && body.result && typeof body.result === 'object') job.resolve(body.result);
      else job.reject(new Error(typeof body.error === 'string' ? body.error.slice(0, 400) : 'Browser operation failed.'));
      return sendJson(res, 200, { accepted: true });
    }
    let params;
    try { params = validateOperation(body?.method, body?.params, { readOnly }); }
    catch (error) { return sendJson(res, 400, { error: error.message }); }
    try { return sendJson(res, 200, { result: await invoke(body.method, params) }); }
    catch (error) { return sendJson(res, 503, { error: error.message }); }
  });
  await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolveListen); });
  return { port: server.address().port, async close() { closePoll(null); failPending('Bridge stopped.'); const closed = new Promise(resolveClose => server.close(resolveClose)); server.closeIdleConnections(); await closed; } };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { token, port, readOnly } = config();
  const bridge = await startBridge({ token, port, readOnly });
  console.error(`Gemini Notebooks local bridge listening on 127.0.0.1:${bridge.port} (${readOnly ? 'read-only' : 'read-write'}).`);
  for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, async () => { await bridge.close(); process.exit(0); });
}
