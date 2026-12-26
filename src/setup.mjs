import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import './pair.mjs';
import { installCommands, personalSkills, portable, sharedSkills } from './commands.mjs';

// npm run setup                      creates the pairing file and prints the next steps
// npm run setup -- --claude          also connects Claude Code
//                  --codex           also connects Codex
//                  --antigravity     also connects Antigravity
// Each of these registers the server and installs the /notebook-... commands.
const path = relative => fileURLToPath(new URL(relative, import.meta.url));
const server = path('./mcp.mjs');
const NAME = 'gemini-notebooks-local';
const command = `"${process.execPath}" "${server}"`;
const tools = {
  '--claude': { label: 'Claude Code', find: `claude mcp get ${NAME}`, add: `claude mcp add --scope user --transport stdio ${NAME} -- ${command}`, install: () => installCommands(personalSkills()) },
  '--codex': { label: 'Codex', find: `codex mcp get ${NAME}`, add: `codex mcp add ${NAME} -- ${command}`, install: () => installCommands(sharedSkills(), portable) },
  '--antigravity': { label: 'Antigravity', find: 'agy mcp list', add: `agy mcp add ${NAME} -- ${command}`, install: () => installCommands(sharedSkills(), portable) },
};
const flags = process.argv.slice(2);
const unknown = flags.filter(flag => !Object.hasOwn(tools, flag));
if (unknown.length) {
  console.error(`Unknown option: ${unknown.join(' ')}. Use any of: ${Object.keys(tools).join(' ')}`);
  process.exit(1);
}
const json = JSON.stringify({ mcpServers: { [NAME]: { command: process.execPath, args: [server] } } }, null, 2);

console.log(`
1. In Chrome, open chrome://extensions and turn on Developer mode.
   Choose "Load unpacked" and select:
     ${path('../extension')}
2. Sign in to https://notebook.google.com with the Google account to use.
3. Click the extension's icon, open Connection settings, choose the pairing
   file shown above, then "Pair with local server".
`);
const slashes = text => String(text).replaceAll('\\', '/');
for (const { label, find, add, install } of flags.map(flag => tools[flag])) {
  const { installed, skipped } = install();
  if (installed.length) console.log(`${label}: commands installed: ${installed.map(name => '/' + name).join(', ')}`);
  if (skipped.length) console.log(`${label}: left alone, because you already have your own: ${skipped.map(name => '/' + name).join(', ')}`);
  const existing = spawnSync(find, { shell: true, encoding: 'utf8' });
  if (existing.status === 0 && slashes(existing.stdout).includes(slashes(server))) console.log(`${label}: already connected.`);
  else if (spawnSync(add, { shell: true, stdio: 'inherit' }).status === 0) console.log(`${label}: connected. Restart it if it is open.`);
  else {
    console.error(`${label}: could not be connected automatically. Check that its command-line tool is installed, then run:\n  ${add}\nOr add this to its MCP settings:\n${json}`);
    process.exitCode = 1;
  }
}
if (!flags.length) {
  console.log(`4. Connect your AI tool. Run one of these, or several options together:\n${Object.entries(tools).map(([flag, { label }]) => `     npm run setup -- ${flag.padEnd(14)} ${label}`).join('\n')}`);
  console.log(`\n   Any other tool that supports local MCP servers, as JSON:\n${json}`);
}
console.log('\nNo bridge window is needed: the server starts and stops with your AI tool.');
