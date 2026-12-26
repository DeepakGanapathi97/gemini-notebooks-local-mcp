import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from './config.mjs';
import { startBridge } from './bridge.mjs';
import { fileURLToPath } from 'node:url';

const { token, port, url, readOnly } = config();
let server;
try {
  server = await startBridge({ token, port, readOnly });
} catch (error) {
  if (error.code !== 'EADDRINUSE') throw error;
  const r = await fetch(url + '/status', { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(3000) });
  if (!r.ok) throw new Error('Port occupied by an unrelated server; not continuing.');
  console.log('Existing authenticated local bridge discovered.');
}
console.log('Loopback bridge ready at 127.0.0.1:' + port + '. Waiting for paired Chrome...');
const report = async result => {
  await writeFile(new URL('../.live-verification.json', import.meta.url), JSON.stringify({ timestamp: new Date().toISOString(), ...result }, null, 2));
};
await report({ connected: false, status: 'waiting-for-browser' });
async function rpc() {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./mcp.mjs', import.meta.url))], { stdio: ['pipe','pipe','inherit'], windowsHide: true });
  const lines = createInterface({input:child.stdout});
  const pending = new Map(); let id = 0;
  lines.on('line', line => {
    try { const msg = JSON.parse(line); const p = pending.get(msg.id); if (p) { pending.delete(msg.id); clearTimeout(p.timer); msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result); } } catch {}
  });
  function send(method, params) {
    return new Promise((resolve, reject) => {
      const n = ++id;
      const timer = setTimeout(() => { pending.delete(n); reject(new Error('MCP request timed out')); }, 40000);
      pending.set(n,{resolve,reject,timer});
      child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params}) + '\n');
    });
  }
  try {
    await send('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'desktop-check',version:'1'}});
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'}) + '\n');
    const list = await send('tools/list',{});
    const result = await send('tools/call',{name:'list_notebooks',arguments:{limit:500}});
    if (result.isError) throw new Error(result.content?.[0]?.text || 'List failed');
    const v = result.structuredContent;
    return { connected:true, mcpTools:list.tools.map(x=>x.name), count:v.items.length, coverage:v.coverage, warning:v.warning, hasIds:v.items.every(x=>Boolean(x.id)), hasTitles:v.items.every(x=>Boolean(x.title)) };
  } finally { child.stdin.end(); child.kill(); lines.close(); }
}
while (true) {
  try {
    const r = await fetch(url+'/status',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(3000)});
    const status = await r.json();
    if (status.connected) {
      console.log('Chrome paired. Testing live MCP notebook listing...');
      await sleep(2500);
      try { const result = await rpc(); await report(result); console.log(JSON.stringify(result,null,2)); break; }
      catch(error) { await report({connected:true,status:'listing-failed',error:error.message}); console.log('Retrying: '+error.message); }
    }
  } catch (error) { console.log('Waiting for local server: '+error.message); }
  await sleep(5000);
}
console.log('Keep this bridge window open for local MCP clients. Ctrl+C stops it.');
if (!server) process.exit(0);
