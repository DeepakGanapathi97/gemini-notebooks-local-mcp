import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import './pair.mjs';

// npm run setup              creates the pairing file and prints the next steps
// npm run setup -- --claude  also registers the server with Claude Code
const path = relative => fileURLToPath(new URL(relative, import.meta.url));
const server = path('./mcp.mjs');
const NAME = 'gemini-notebooks-local';
const quote = value => `"${value}"`;
const add = ['claude', 'mcp', 'add', '--scope', 'user', '--transport', 'stdio', NAME, '--', quote(process.execPath), quote(server)].join(' ');

console.log(`
1. In Chrome, open chrome://extensions and turn on Developer mode.
   Choose "Load unpacked" and select:
     ${path('../extension')}
2. Sign in to https://notebook.google.com with the Google account to use.
3. Click the extension's icon, open Connection settings, choose the pairing
   file shown above, then "Pair with local server".
`);
if (process.argv.includes('--claude')) {
  const run = spawnSync(add, { shell: true, stdio: 'inherit' });
  if (run.status !== 0) {
    console.error('Claude Code registration did not finish. If it already exists, that is fine. Otherwise run:\n  ' + add);
    process.exitCode = 1;
  }
} else {
  console.log('4. Register with Claude Code (or rerun this with: npm run setup -- --claude):\n     ' + add);
  console.log('\n   Other MCP clients, as JSON:\n' + JSON.stringify({ mcpServers: { [NAME]: { command: process.execPath, args: [server] } } }, null, 2));
}
console.log('\nNo bridge window is needed: the server starts and stops with your AI tool.');
