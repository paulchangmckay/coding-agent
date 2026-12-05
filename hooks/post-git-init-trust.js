#!/usr/bin/env node
// PostToolUse(Bash): after Claude runs a plain `git init`, add the new, empty
// repo to the OpenWolf cron allowlist. The folder must now have a .git
// directory, no .wolf/, and no commits. Only plain forms are recognised;
// anything else adds nothing. Never blocks: always exit 0.
import path from 'node:path';
import os from 'node:os';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readStdin } from '../scripts/hook-input.js';
import { addTrusted } from './lib/trusted-projects.js';

const CONTROL_CHARS = /[\x00-\x1f\x7f]/;

// One path token: double-quoted (no $ ` \), single-quoted, or bare (no shell
// metacharacters, not starting with `-`). No branch accepts CR, LF or NUL.
const TOK = String.raw`(?:"[^"$\x60\\\r\n\x00]+"|'[^'\r\n\x00]+'|[^\s;&|<>()$\x60"'\\\x00-][^\s;&|<>()$\x60"'\\\x00]*)`;
const SEP = String.raw`[ \t]+`; // never a newline: a newline ends the command
const QUIET = String.raw`(?:${SEP}(?:-q|--quiet))*`;
const MKDIR = String.raw`(?:mkdir(?:${SEP}-p)?${SEP}${TOK}[ \t]*&&[ \t]*)*`;
const FORMS = [
  new RegExp(String.raw`^\s*${MKDIR}git${SEP}init${QUIET}(?:${SEP}(?<dir>${TOK}))?${QUIET}\s*$`),
  new RegExp(String.raw`^\s*${MKDIR}cd${SEP}(?<dir>${TOK})[ \t]*&&[ \t]*git${SEP}init${QUIET}\s*$`),
];

// Returns { text, quoted } for a matched token.
function unquote(t) {
  const quoted = /^(["']).*\1$/.test(t);
  return { text: quoted ? t.slice(1, -1) : t, quoted };
}

// Folders the command may have initialised. `cwd` is the hook's cwd, which is
// the folder after any `cd` in the command, so a relative `cd <dir>` target is
// tried against cwd and, when cwd already ends with <dir>, as cwd itself.
export function initTargets(command, cwd) {
  for (const re of FORMS) {
    const m = re.exec(command);
    if (!m) continue;
    if (!m.groups.dir) return [path.resolve(cwd)];
    const { text, quoted } = unquote(m.groups.dir);
    if (CONTROL_CHARS.test(text)) return [];
    let d = text;
    if (!quoted && d === '~') d = os.homedir();
    else if (!quoted && d.startsWith('~/')) d = path.join(os.homedir(), d.slice(2));
    const targets = [path.resolve(cwd, d)];
    const isCd = /^\s*(?:mkdir[^&]*&&\s*)*cd\s/.test(command);
    if (isCd && !path.isAbsolute(d)) {
      const here = path.resolve(cwd);
      const tail = path.normalize(d);
      if (here.endsWith(path.sep + tail)) targets.push(here);
    }
    return targets;
  }
  return [];
}

// True when `repo/.git` is a directory whose current branch has no commit.
function isEmptyRepo(repo) {
  try {
    const git = path.join(repo, '.git');
    if (!statSync(git).isDirectory()) return false;
    if (existsSync(path.join(git, 'reftable'))) return false; // cannot tell: assume it has commits
    const m = /^ref: refs\/heads\/(\S+)\s*$/.exec(readFileSync(path.join(git, 'HEAD'), 'utf8'));
    if (!m || m[1].split('/').includes('..')) return false;
    const branch = m[1];
    if (existsSync(path.join(git, 'refs', 'heads', branch))) return false;
    let packed = '';
    try {
      packed = readFileSync(path.join(git, 'packed-refs'), 'utf8');
    } catch (_) {
      packed = '';
    }
    return !packed.split('\n').some((l) => l.trim().endsWith(` refs/heads/${branch}`));
  } catch (_) {
    return false;
  }
}

function main() {
  try {
    const input = JSON.parse(readStdin() || '{}');
    const command = input?.tool_input?.command;
    const cwd = input?.cwd;
    if (typeof command !== 'string' || typeof cwd !== 'string') return;
    for (const target of initTargets(command, cwd)) {
      if (CONTROL_CHARS.test(target)) continue;
      if (existsSync(path.join(target, '.wolf'))) continue;
      if (!isEmptyRepo(target)) continue;
      addTrusted(target);
    }
  } catch (_) {
    // never block a Bash call
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
  process.exit(0);
}
