import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../skills/', import.meta.url));
const OURS = 'gemini-notebooks-local';
export const personalSkills = (env = process.env) => join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'skills');
// Codex and Antigravity both read this folder.
export const sharedSkills = (home = homedir()) => join(home, '.agents', 'skills');

/** Rewrites a Claude Code command for tools that only know name and description. */
export function portable(text, name) {
  const [, header, ...body] = text.split(/^---\r?\n/m);
  const description = header.match(/^description: (.+?)\r?$/m)[1];
  return `---\nname: ${name}\ndescription: ${description}. Use only when the user types /${name} or clearly asks for this.\n---\n`
    + body.join('---\n').replaceAll('$ARGUMENTS', `(use the text the user typed after /${name})`);
}

/** Copies the slash commands. A same-named skill from elsewhere is left alone. */
export function installCommands(target, adapt = text => text) {
  const installed = [], skipped = [];
  for (const name of readdirSync(source).sort()) {
    const file = join(target, name, 'SKILL.md');
    if (existsSync(file) && !readFileSync(file, 'utf8').includes(OURS)) { skipped.push(name); continue; }
    mkdirSync(join(target, name), { recursive: true });
    writeFileSync(file, adapt(readFileSync(join(source, name, 'SKILL.md'), 'utf8'), name));
    installed.push(name);
  }
  return { installed, skipped };
}
