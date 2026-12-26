import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const token = randomBytes(32).toString('base64url');
const freePort = async () => { const s = createServer().listen(0, '127.0.0.1'); await once(s, 'listening'); const { port } = s.address(); s.close(); await once(s, 'close'); return port; };
function client(port, env = {}) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../src/mcp.mjs', import.meta.url))], {
    env: { ...process.env, GEMINI_NOTEBOOKS_BRIDGE_TOKEN: token, GEMINI_NOTEBOOKS_BRIDGE_PORT: String(port), GEMINI_NOTEBOOKS_CONNECT_WAIT_MS: '0', ...env }, stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = new Map(); let next = 0;
  createInterface({ input: child.stdout }).on('line', line => { const m = JSON.parse(line); waiting.get(m.id)?.(m); });
  const rpc = (method, params = {}) => new Promise(done => { const id = ++next; waiting.set(id, done); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  return { child, rpc, init: () => rpc('initialize', { protocolVersion: '2025-11-25' }), call: (name, args = {}) => rpc('tools/call', { name, arguments: args }),
    async stop() { const exit = once(child, 'exit'); child.stdin.end(); return (await exit)[0]; } };
}
const status = port => fetch(`http://127.0.0.1:${port}/status`, { headers: { Authorization: `Bearer ${token}` } });

test('the MCP server hosts the bridge, another client takes over, and nothing is left running', async t => {
  const port = await freePort();
  const first = client(port), second = client(port);
  t.after(() => { first.child.kill(); second.child.kill(); });
  await first.init();
  assert.equal((await first.call('connection_status')).result.structuredContent.connected, false);
  await second.init();
  assert.equal((await second.call('connection_status')).result.isError, false);
  assert.match((await second.call('list_notebooks')).result.content[0].text, /Chrome is not connected/);
  assert.equal(await first.stop(), 0);
  assert.equal((await second.call('connection_status')).result.isError, false);
  assert.equal((await status(port)).status, 200);
  assert.equal(await second.stop(), 0);
  await assert.rejects(status(port));
});
test('read-only installations do not offer or accept writes', async t => {
  const c = client(await freePort(), { GEMINI_NOTEBOOKS_READ_ONLY: '1' });
  t.after(() => c.child.kill());
  await c.init();
  assert.deepEqual((await c.rpc('tools/list')).result.tools.map(x => x.name), ['connection_status', 'list_notebooks']);
  assert.equal((await c.call('delete_notebook', { notebook_id: 'x'.repeat(20), confirm_title: 'x' })).error.code, -32602);
  await c.stop();
});
