import { createInterface } from 'node:readline';
import { config } from './config.mjs';

const { url, token } = config();
const serverInfo = { name: 'gemini-notebooks-local-mcp', version: '0.2.0' };
const capabilities = { tools: { listChanged: false } };
const legacyVersions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const tools = [
  { name: 'connection_status', description: 'Check whether the local Chrome extension is connected.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: 'list_notebooks', description: 'Read notebook cards visible on the open NotebookLM dashboard. Coverage may be partial. Does not read sources or modify notebooks.', inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 500, default: 100 } }, additionalProperties: false }, annotations: { readOnlyHint: true } },
];
async function request(path, body) {
  const response = await fetch(`${url}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(35_000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Local bridge returned an error.');
  return data;
}
function reply(id, result) { process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, result })}\n`); }
function error(id, code, message) { process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } })}\n`); }
const read = createInterface({ input: process.stdin, crlfDelay: Infinity });
let initialized = false;
read.on('line', async line => {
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
        return reply(id, { protocolVersion: legacyVersions.includes(requested) ? requested : legacyVersions[0], capabilities, serverInfo });
      }
      case 'ping': return reply(id, {});
      case 'tools/list': return initialized ? reply(id, { tools }) : error(id, -32002, 'Initialize the MCP server first');
      case 'tools/call': {
        if (!initialized) return error(id, -32002, 'Initialize the MCP server first');
        const name = msg.params?.name; const args = msg.params?.arguments ?? {};
        if (!args || typeof args !== 'object' || Array.isArray(args)) return error(id, -32602, 'Invalid tool arguments');
        let result;
        try {
          if (name === 'connection_status' && !Object.keys(args).length) result = await request('/status');
          else if (name === 'list_notebooks' && Object.keys(args).every(k => k === 'limit')) {
            const limit = args.limit ?? 100;
            if (!Number.isInteger(limit) || limit < 1 || limit > 500) return error(id, -32602, 'Invalid limit');
            result = (await request('/rpc', { method: name, params: { limit } })).result;
          } else return error(id, -32602, 'Unknown tool or invalid arguments');
          return reply(id, { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: false });
        } catch (e) { return reply(id, { isError: true, content: [{ type: 'text', text: `Local connector: ${e.message}` }] }); }
      }
      default: return error(id, -32601, 'Method not found');
    }
  } catch { return error(id, -32603, 'Internal error'); }
});
