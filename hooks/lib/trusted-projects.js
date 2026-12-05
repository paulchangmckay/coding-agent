// Which projects the OpenWolf cron gate may run in. Trusted: ~/.claude itself,
// plus each folder listed (one path per line, `#` comments) in
// ~/.claude/openwolf-trusted.local. Paths compare by realpath. Every function
// fails safe: on any error a folder is untrusted and nothing throws.
import { appendFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const NOTICE_INTERVAL_MS = 24 * 60 * 60 * 1000;

const claudeDir = () => path.join(os.homedir(), '.claude');

export function trustFilePath() {
  return path.join(claudeDir(), 'openwolf-trusted.local');
}

function real(p) {
  try {
    return realpathSync(p);
  } catch (_) {
    return null;
  }
}

function expandHome(p) {
  if (p === '~') return os.homedir();
  return p.startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p;
}

function readRaw() {
  try {
    return readFileSync(trustFilePath(), 'utf8');
  } catch (_) {
    return '';
  }
}

function listedPaths() {
  return readRaw()
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map(expandHome)
    .filter((l) => path.isAbsolute(l));
}

const CONTROL_CHARS = /[\x00-\x1f\x7f]/;

export function isTrusted(dir) {
  try {
    const target = real(dir);
    if (!target) return false;
    if (target === real(claudeDir())) return true;
    return listedPaths().some((p) => real(p) === target);
  } catch (_) {
    return false;
  }
}

export function addTrusted(dir) {
  try {
    if (typeof dir !== 'string' || CONTROL_CHARS.test(dir)) return false;
    const abs = path.resolve(dir);
    const resolved = real(abs) || abs;
    const already = listedPaths().some((p) => p === abs || p === resolved || (real(p) !== null && real(p) === resolved));
    if (already) return true;
    mkdirSync(claudeDir(), { recursive: true });
    const raw = readRaw();
    const prefix = raw && !raw.endsWith('\n') ? '\n' : '';
    appendFileSync(trustFilePath(), `${prefix}${resolved}\n`);
    return true;
  } catch (_) {
    return false;
  }
}

export function noticeDue(dir, now = Date.now()) {
  try {
    const key = real(dir) || path.resolve(dir);
    const stateDir = path.join(claudeDir(), 'hook-state');
    const statePath = path.join(stateDir, 'openwolf-untrusted-notice.json');
    let state = {};
    try {
      state = JSON.parse(readFileSync(statePath, 'utf8')) || {};
    } catch (_) {
      state = {};
    }
    const last = Number(state[key]) || 0;
    if (now - last < NOTICE_INTERVAL_MS) return false;
    state[key] = now;
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(statePath, JSON.stringify(state, null, 2));
    return true;
  } catch (_) {
    return false;
  }
}
