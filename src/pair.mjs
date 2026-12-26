import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { configPath, resolveConfig } from './config.mjs';

if (!existsSync(configPath)) {
  writeFileSync(configPath, JSON.stringify({ port: 18741, token: randomBytes(32).toString('base64url') }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
}
const { token, port } = resolveConfig(JSON.parse(readFileSync(configPath, 'utf8')));
console.log('Local pairing configuration (keep private; never commit).');
console.log('Pairing file: ' + fileURLToPath(configPath));
console.log('Port: ' + port);
console.log('Import the pairing file from the Chrome extension connection settings.');
if (process.argv.includes('--show-key')) console.log('Pairing key (keep private): ' + token);
