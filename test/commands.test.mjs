import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installCommands, personalSkills, portable, sharedSkills } from '../src/commands.mjs';

const read = (dir, name) => readFileSync(join(dir, name, 'SKILL.md'), 'utf8');
const names = ['notebook-create', 'notebook-delete', 'notebook-list', 'notebook-rename'];

test('slash commands install, update, and never replace a skill from elsewhere', t => {
  const dir = mkdtempSync(join(tmpdir(), 'notebook commands ')); t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, 'notebook-list')); writeFileSync(join(dir, 'notebook-list', 'SKILL.md'), 'mine');
  assert.deepEqual(installCommands(dir), { installed: names.filter(n => n !== 'notebook-list'), skipped: ['notebook-list'] });
  assert.equal(read(dir, 'notebook-list'), 'mine');
  writeFileSync(join(dir, 'notebook-create', 'SKILL.md'), 'old gemini-notebooks-local version');
  installCommands(dir);
  assert.match(read(dir, 'notebook-create'), /\$ARGUMENTS/);
});
test('commands run only when typed, and delete is never pre-approved', t => {
  const dir = mkdtempSync(join(tmpdir(), 'nb-')); t.after(() => rmSync(dir, { recursive: true }));
  installCommands(dir);
  for (const name of names) {
    const header = read(dir, name).split(/^---\r?$/m)[1];
    assert.match(header, new RegExp(`^name: ${name}\\r?$`, 'm'));
    assert.match(header, /^disable-model-invocation: true\r?$/m);
    assert.doesNotMatch(header, /__delete_notebook/);
  }
});
test('the personal skills folder follows CLAUDE_CONFIG_DIR', () => {
  assert.equal(personalSkills({ CLAUDE_CONFIG_DIR: join('x', 'y') }), join('x', 'y', 'skills'));
});
test('other AI tools get the same commands without anything only Claude Code understands', t => {
  const dir = mkdtempSync(join(tmpdir(), 'nb-')); t.after(() => rmSync(dir, { recursive: true }));
  assert.deepEqual(installCommands(dir, portable), { installed: names, skipped: [] });
  for (const name of names) {
    const [, header, body] = read(dir, name).split(/^---\r?$/m);
    assert.deepEqual(header.trim().split(/\r?\n/).map(line => line.split(':')[0]), ['name', 'description']);
    assert.match(header, new RegExp(`/${name}\\b`));
    assert.doesNotMatch(body, /\$ARGUMENTS/);
    assert.match(body, new RegExp(`typed after /${name}\\b`));
  }
  assert.match(read(dir, 'notebook-delete'), /Ask for a clear yes and stop/);
});
test('Codex and Antigravity share one skills folder', () => {
  assert.equal(sharedSkills(join('home', 'me')), join('home', 'me', '.agents', 'skills'));
});
