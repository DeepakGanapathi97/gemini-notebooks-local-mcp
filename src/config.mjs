import { readFileSync } from 'node:fs';

export const configPath = new URL('../.bridge-local.json', import.meta.url);
export function resolveConfig(file = {}, env = {}) {
  // Legacy names remain supported for existing local installations.
  const token = env.GEMINI_NOTEBOOKS_BRIDGE_TOKEN || env.NOTEBOOKLM_BRIDGE_TOKEN || file.token;
  const port = Number(env.GEMINI_NOTEBOOKS_BRIDGE_PORT || env.NOTEBOOKLM_BRIDGE_PORT || file.port || 18741);
  if (!token || !/^[A-Za-z0-9_-]{40,100}$/.test(token)) {
    throw new Error('Local bridge pairing is required. Run npm run setup first.');
  }
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid bridge port.');
  const readOnly = file.readOnly === true || env.GEMINI_NOTEBOOKS_READ_ONLY === '1';
  return { token, port, readOnly, url: `http://127.0.0.1:${port}` };
}
export function config() {
  let file = {};
  try { file = JSON.parse(readFileSync(configPath, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return resolveConfig(file, process.env);
}
