import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from './config.mjs';
import { startBridge, VERSION } from './bridge.mjs';
import { validateOperation, WRITES } from './operations.mjs';

const { url, token, port, readOnly } = config();
const serverInfo = { name: 'gemini-notebooks-local-mcp', version: VERSION };
const capabilities = { tools: { listChanged: false } };
const legacyVersions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
// The extension retries every 30 seconds, so a new bridge may wait that long.
const CONNECT_WAIT_MS = Number(process.env.GEMINI_NOTEBOOKS_CONNECT_WAIT_MS ?? 40_000);
const OUTDATED = 'An older bridge is still running. Close its window, then try again.';

const id = { type: 'string', pattern: '^[A-Za-z0-9_-]{10,128}$', description: 'Notebook ID from list_notebooks.' };
const title = { type: 'string', minLength: 1, maxLength: 200 };
const schema = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const tools = [
  { name: 'connection_status', description: 'Check whether the local Chrome extension is connected.', inputSchema: schema(), annotations: { readOnlyHint: true } },
  { name: 'list_notebooks', description: 'List the notebooks shown on the Gemini Notebook (formerly NotebookLM) dashboard of the Google account signed in to this browser. Coverage may be partial. Does not read sources.', inputSchema: schema({ limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 } }), annotations: { readOnlyHint: true } },
  { name: 'create_notebook', description: 'Create an empty notebook with the given title. If the result has a warning, the notebook exists: do not create it again.', inputSchema: schema({ title }, ['title']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false } },
  { name: 'rename_notebook', description: 'Change the title of a notebook.', inputSchema: schema({ notebook_id: id, title }, ['notebook_id', 'title']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true } },
  { name: 'delete_notebook', description: 'PERMANENTLY delete a notebook with all its sources and notes. This cannot be undone. Before calling, tell the user which notebook will be deleted and get their agreement. confirm_title must be its exact current title.', inputSchema: schema({ notebook_id: id, confirm_title: { type: 'string', minLength: 1, maxLength: 240, description: 'Exact current title, as a check that the ID is the intended notebook.' } }, ['notebook_id', 'confirm_title']), annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false } },
].filter(tool => !(readOnly && WRITES.has(tool.name)));
const PARAMS = {
  list_notebooks: args => args,
  create_notebook: args => args,
  rename_notebook: ({ notebook_id, ...rest }) => ({ id: notebook_id, ...rest }),
  delete_notebook: ({ notebook_id, confirm_title, ...rest }) => ({ id: notebook_id, confirmTitle: confirm_title, ...rest }),
};

async function request(path, body, timeout = 5_000) {
  const response = await fetch(`${url}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeout),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Local bridge returned an error.');
  return data;
}

// One bridge serves every MCP client on this computer. Whichever client starts
// first hosts it; if that client exits, the next call from another takes over.
let hosted = null, starting = null;
function ensureBridge() {
  if (hosted) return Promise.resolve();
  starting ??= (async () => {
    try { hosted = await startBridge({ token, port, readOnly }); }
    catch (error) {
      if (error.code !== 'EADDRINUSE') throw error;
      let status;
      try { status = await request('/status'); }
      catch { throw new Error(`Port ${port} is in use by another program or by a bridge with a different pairing key.`); }
      if (typeof status?.connected !== 'boolean') throw new Error(`Port ${port} is in use by another program.`);
    }
  })().finally(() => { starting = null; });
  return starting;
}
async function waitForBrowser() {
  const end = Date.now() + CONNECT_WAIT_MS;
  for (;;) {
    const status = await request('/status');
    if (status.connected || Date.now() >= end) return status;
    await sleep(500);
  }
}
async function callTool(name, args) {
  await ensureBridge();
  if (name === 'connection_status') {
    const status = await request('/status');
    return status.connected ? status : { ...status, hint: 'Open Chrome with the extension installed and paired. After a restart it can take up to 30 seconds to reconnect.' };
  }
  const params = PARAMS[name](args);
  const status = await waitForBrowser();
  if (!status.connected) throw new Error('Chrome is not connected. Open Chrome, and check that the extension is installed and paired.');
  if (WRITES.has(name)) {
    if (!status.version) throw new Error(OUTDATED);
    if (!status.extensionVersion) throw new Error('The Chrome extension is an older version. Reload it on chrome://extensions, then try again.');
  }
  return (await request('/rpc', { method: name, params }, WRITES.has(name) ? 100_000 : 35_000)).result;
}

function reply(id, result) { process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`); }
function error(id, code, message) { process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } })}\n`); }
let initialized = false;
async function handle(line) {
  if (line.length > 64 * 1024) return error(null, -32600, 'Request too large');
  let msg; try { msg = JSON.parse(line); } catch { return error(null, -32700, 'Parse error'); }
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return error(msg?.id ?? null, -32600, 'Invalid Request');
  if (!Object.hasOwn(msg, 'id')) return;
  const id = msg.id;
  try {
    switch (msg.method) {
      case 'initialize': {
        const requested = msg.params?.protocolVersion;
        if (typeof requested !== 'string') return error(id, -32602, 'protocolVersion is required');
        initialized = true;
        // Start early so Chrome can connect before the first call needs it.
        ensureBridge().catch(() => {});
        return reply(id, { protocolVersion: legacyVersions.includes(requested) ? requested : legacyVersions[0], capabilities, serverInfo });
      }
      case 'ping': return reply(id, {});
      case 'tools/list': return initialized ? reply(id, { tools }) : error(id, -32002, 'Initialize the MCP server first');
      case 'tools/call': {
        if (!initialized) return error(id, -32002, 'Initialize the MCP server first');
        const name = msg.params?.name; const args = msg.params?.arguments ?? {};
        if (!args || typeof args !== 'object' || Array.isArray(args)) return error(id, -32602, 'Invalid tool arguments');
        if (!tools.some(tool => tool.name === name)) return error(id, -32602, 'Unknown tool');
        try {
          if (name === 'connection_status') { if (Object.keys(args).length) throw new Error('Invalid arguments'); }
          else validateOperation(name, PARAMS[name](args), { readOnly });
        } catch (e) { return error(id, -32602, e.message); }
        try {
          const result = await callTool(name, args);
          return reply(id, { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: false });
        } catch (e) { return reply(id, { isError: true, content: [{ type: 'text', text: `Local connector: ${e.message}` }] }); }
      }
      default: return error(id, -32601, 'Method not found');
    }
  } catch { return error(id, -32603, 'Internal error'); }
}

const read = createInterface({ input: process.stdin, crlfDelay: Infinity });
const running = new Set();
read.on('line', line => { const job = handle(line).finally(() => running.delete(job)); running.add(job); });
// Finish answering, then release the port and leave nothing running.
read.on('close', async () => {
  await Promise.allSettled([...running]);
  await starting?.catch(() => {});
  if (hosted) await Promise.race([hosted.close(), sleep(2_000)]);
  process.stdout.write('', () => process.exit(0));
});
