import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { startBridge, VERSION } from '../src/bridge.mjs';

const token = randomBytes(32).toString('base64url');
const origin = `chrome-extension://${'a'.repeat(32)}`;
const fixture = { items: [{ id: 'fixture-notebook-01', title: 'Local test notebook' }], coverage: 'visible-dom-only' };
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test('loopback bridge rejects unauthorized clients, disallowed operations and performs MCP stdio round trip', async t => {
  const bridge = await startBridge({ token, port: 0, timeoutMs: 3_000, pollMs: 500 });
  t.after(() => bridge.close());
  const base = `http://127.0.0.1:${bridge.port}`;
  const post = (path, body, extra = {}) => fetch(`${base}${path}`, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(body) });
  assert.equal((await fetch(`${base}/status`)).status, 401);
  assert.equal((await fetch(`${base}/status`, { headers: { ...headers, Origin: 'https://example.com' } })).status, 401);
  assert.deepEqual(await (await fetch(`${base}/status`, { headers })).json(), { connected: false, mode: 'read-write', version: VERSION, extensionVersion: null });
  assert.equal((await post('/rpc', { method: 'delete_notebook' })).status, 400);
  assert.equal((await post('/rpc', { method: 'share_notebook', params: {} })).status, 400);
  assert.equal((await post('/rpc', { method: 'list_notebooks' })).status, 503);
  assert.equal((await post('/browser/poll', { clientId: randomUUID() }, { Origin: 'https://example.com' })).status, 403);
  assert.equal((await post('/browser/poll', { clientId: randomUUID() }, { Origin: origin, Authorization: 'Bearer wrong' })).status, 401);

  const clientId = randomUUID();
  let active = true;
  const simulateBrowser = async () => {
    while (active) {
      const res = await post('/browser/poll', { clientId, version: '0.3.0' }, { Origin: origin });
      assert.equal(res.status, 200);
      const { request } = await res.json();
      if (!request) continue;
      assert.equal(request.method, 'list_notebooks');
      const posted = await post('/browser/result', { clientId, id: request.id, ok: true, result: fixture }, { Origin: origin });
      assert.equal(posted.status, 200);
    }
  };
  const peer = simulateBrowser();
  t.after(async () => { active = false; await peer; });
  for (let i = 0; i < 50; i++) {
    if ((await (await fetch(`${base}/status`, { headers })).json()).connected) break;
    await delay(20);
  }
  assert.equal((await post('/browser/poll', { clientId: randomUUID() }, { Origin: origin })).status, 409);

  const child = spawn(process.execPath, [fileURLToPath(new URL('../src/mcp.mjs', import.meta.url))], {
    env: { ...process.env, NOTEBOOKLM_BRIDGE_TOKEN: token, NOTEBOOKLM_BRIDGE_PORT: String(bridge.port) }, stdio: ['pipe', 'pipe', 'pipe']
  });
  t.after(() => child.kill());
  const input = createInterface({ input: child.stdout });
  let nextId = 0;
  const waiting = new Map();
  input.on('line', line => { const result = JSON.parse(line); const done = waiting.get(result.id); if (done) { waiting.delete(result.id); done(result); } });
  function rpc(method, params = {}) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { waiting.delete(id); reject(new Error(`MCP request timed out: ${method}`)); }, 5_000);
      waiting.set(id, response => { clearTimeout(timer); resolve(response); });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }
  const init = await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(init.result.protocolVersion, '2025-11-25');
  const discovered = await rpc('tools/list');
  assert.deepEqual(discovered.result.tools.map(tool => tool.name).sort(), ['connection_status', 'create_notebook', 'delete_notebook', 'list_notebooks', 'rename_notebook']);
  assert.equal(discovered.result.tools.find(tool => tool.name === 'delete_notebook').annotations.destructiveHint, true);
  const status = await rpc('tools/call', { name: 'connection_status', arguments: {} });
  assert.deepEqual(status.result.structuredContent, { connected: true, mode: 'read-write', version: VERSION, extensionVersion: '0.3.0' });
  const list = await rpc('tools/call', { name: 'list_notebooks', arguments: { limit: 25 } });
  assert.deepEqual(list.result.structuredContent, fixture);
  const invalid = await rpc('tools/call', { name: 'list_notebooks', arguments: { limit: 501 } });
  assert.equal(invalid.error.code, -32602);
  active = false; await peer;
  child.stdin.end();
});
