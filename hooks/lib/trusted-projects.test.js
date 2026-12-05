import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { trustFilePath, isTrusted, addTrusted, noticeDue } from './trusted-projects.js';

let root, home, savedHome;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'trust-'));
  home = join(root, 'home');
  mkdirSync(join(home, '.claude'), { recursive: true });
  savedHome = process.env.HOME;
  process.env.HOME = home;
});
afterEach(() => {
  process.env.HOME = savedHome;
  rmSync(root, { recursive: true, force: true });
});

const mk = (name) => { const d = join(root, name); mkdirSync(d, { recursive: true }); return d; };

test('trustFilePath is under HOME/.claude', () => {
  assert.equal(trustFilePath(), join(home, '.claude', 'openwolf-trusted.local'));
});

test('~/.claude itself is trusted with no trust file', () => {
  assert.equal(existsSync(trustFilePath()), false);
  assert.equal(isTrusted(join(home, '.claude')), true);
});

test('an unlisted folder is not trusted; a missing file trusts only ~/.claude', () => {
  assert.equal(isTrusted(mk('p')), false);
});

test('a listed folder is trusted', () => {
  const p = mk('p');
  writeFileSync(trustFilePath(), `${p}\n`);
  assert.equal(isTrusted(p), true);
});

test('a symlink to a listed folder is trusted', () => {
  const p = mk('p');
  const link = join(root, 'link');
  symlinkSync(p, link);
  writeFileSync(trustFilePath(), `${p}\n`);
  assert.equal(isTrusted(link), true);
});

test('comment, blank and missing-path lines are ignored', () => {
  const p = mk('p');
  writeFileSync(trustFilePath(), `# ${p}\n\n${join(root, 'gone')}\n`);
  assert.equal(isTrusted(p), false);
});

test('~/ in the trust file expands to HOME', () => {
  mkdirSync(join(home, 'proj'));
  writeFileSync(trustFilePath(), '~/proj\n');
  assert.equal(isTrusted(join(home, 'proj')), true);
});

test('a folder that does not exist is not trusted', () => {
  assert.equal(isTrusted(join(root, 'nope')), false);
});

test('addTrusted appends once and dedupes', () => {
  const p = mk('p');
  assert.equal(addTrusted(p), true);
  assert.equal(addTrusted(p), true);
  const lines = readFileSync(trustFilePath(), 'utf8').split('\n').filter(Boolean);
  assert.equal(lines.length, 1);
  assert.equal(isTrusted(p), true);
});

test('addTrusted accepts a folder that does not exist yet', () => {
  const future = join(root, 'future');
  assert.equal(addTrusted(future), true);
  mkdirSync(future);
  assert.equal(isTrusted(future), true);
});

test('addTrusted starts a new line when the file lacks a trailing newline', () => {
  const a = mk('a');
  const b = mk('b');
  writeFileSync(trustFilePath(), a);
  addTrusted(b);
  assert.equal(isTrusted(a), true);
  assert.equal(isTrusted(b), true);
});

test('noticeDue is true once, then false within a day, then true after', () => {
  const p = mk('p');
  const t0 = Date.UTC(2026, 0, 1);
  assert.equal(noticeDue(p, t0), true);
  assert.equal(noticeDue(p, t0 + 60_000), false);
  assert.equal(noticeDue(p, t0 + 25 * 3600_000), true);
  assert.equal(existsSync(join(home, '.claude', 'hook-state', 'openwolf-untrusted-notice.json')), true);
});

test('a relative line such as "." does not trust the cwd', () => {
  const p = mk('p');
  const savedCwd = process.cwd();
  try {
    process.chdir(p);
    writeFileSync(trustFilePath(), '.\n');
    assert.equal(isTrusted(p), false);
  } finally {
    process.chdir(savedCwd);
  }
});

test('addTrusted refuses a path with a newline or other control character and writes nothing', () => {
  const p = mk('p');
  for (const bad of [`${p}\nextra`, `${p}\rextra`, `${p}\0extra`, `${p}\x7fextra`]) {
    assert.equal(addTrusted(bad), false);
  }
  assert.equal(existsSync(trustFilePath()), false);
});
