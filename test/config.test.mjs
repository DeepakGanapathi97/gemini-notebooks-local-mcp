import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveConfig } from '../src/config.mjs';

const token = 'a'.repeat(43);
const other = 'b'.repeat(43);

test('platform-neutral pairing defaults to the localhost file configuration', () => {
  assert.deepEqual(resolveConfig({token}), {token,port:18741,url:'http://127.0.0.1:18741'});
});

test('new environment variable names take precedence and legacy names remain supported', () => {
  assert.equal(resolveConfig({token,port:18741},{GEMINI_NOTEBOOKS_BRIDGE_TOKEN:other,GEMINI_NOTEBOOKS_BRIDGE_PORT:'18742',NOTEBOOKLM_BRIDGE_TOKEN:token}).token, other);
  assert.equal(resolveConfig({token},{NOTEBOOKLM_BRIDGE_PORT:'18743'}).port, 18743);
});

test('reject invalid or missing tokens and invalid ports', () => {
  assert.throws(()=>resolveConfig({}),/pairing is required/);
  assert.throws(()=>resolveConfig({token:'short'}),/pairing is required/);
  assert.throws(()=>resolveConfig({token,port:99999}),/Invalid bridge port/);
});
