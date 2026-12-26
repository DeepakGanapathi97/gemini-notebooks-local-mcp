import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../skills/', import.meta.url));
const OURS = 'gemini-notebooks-local';
export const personalSkills = (env = process.env) => join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'skills');

/** Copies the slash commands. A same-named skill from elsewhere is left alone. */
export function installCommands(target) {
  const installed = [], skipped = [];
  for (const name of readdirSync(source).sort()) {
    const file = join(target, name, 'SKILL.md');
    if (existsSync(file) && !readFileSync(file, 'utf8').includes(OURS)) { skipped.push(name); continue; }
    mkdirSync(join(target, name), { recursive: true });
    writeFileSync(file, readFileSync(join(source, name, 'SKILL.md'), 'utf8'));
    installed.push(name);
  }
  return { installed, skipped };
}
