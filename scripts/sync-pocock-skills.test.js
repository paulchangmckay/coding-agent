import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./sync-pocock-skills.sh', import.meta.url));

const GOOD_PATCH = `--- a/alpha/SKILL.md
+++ b/alpha/SKILL.md
@@ -1,4 +1,5 @@
 ---
 name: alpha
 description: A
+disable-model-invocation: true
 ---
`;

const BAD_PATCH = `--- a/alpha/SKILL.md
+++ b/alpha/SKILL.md
@@ -1,4 +1,5 @@
 ---
 name: alpha
 description: NOT THE REAL LINE
+disable-model-invocation: true
 ---
`;

function git(cwd, ...args) {
  return execFileSync(
    'git',
    ['-C', cwd, '-c', 'user.email=t@t.t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args],
    { encoding: 'utf8' },
  ).trim();
}

function setup(patchText = GOOD_PATCH, { license = true, manifest = 'Pinned SHA: none\n' } = {}) {
  const base = mkdtempSync(join(tmpdir(), 'pocock-sync-'));
  const upstream = join(base, 'upstream');
  const target = join(base, 'target');
  const patches = join(base, 'patches');
  for (const dir of [upstream, join(target, 'skills'), patches]) mkdirSync(dir, { recursive: true });

  for (const name of ['alpha', 'beta']) {
    const dir = join(upstream, 'skills', 'engineering', name);
    mkdirSync(join(dir, 'agents'), { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${name}\ndescription: A\n---\n`);
    writeFileSync(join(dir, 'extra.md'), `extra for ${name}\n`);
    writeFileSync(join(dir, 'agents', 'openai.yaml'), 'interface: {}\n');
  }
  if (license) writeFileSync(join(upstream, 'LICENSE'), 'MIT License\n\nCopyright (c) test\n');
  execFileSync('git', ['init', '-q', upstream]);
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-q', '-m', 'initial');
  const sha = git(upstream, 'rev-parse', 'HEAD');

  writeFileSync(join(target, 'skills', 'UPSTREAM-pocock.md'), manifest);
  writeFileSync(join(patches, '01-test.patch'), patchText);

  const env = {
    ...process.env,
    POCOCK_SKILLS_REPO: upstream,
    POCOCK_TARGET_ROOT: target,
    POCOCK_PATCH_DIR: patches,
    POCOCK_SKILLS: 'alpha beta',
  };
  return { base, target, sha, env };
}

function run(env, ...args) {
  return spawnSync('bash', [SCRIPT, ...args], { env, encoding: 'utf8' });
}

test('copies listed skills, drops agents/, applies patches, copies licence, pins SHA', () => {
  const { base, target, sha, env } = setup();
  try {
    const r = run(env, sha);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(target, 'skills', 'alpha', 'extra.md')));
    assert.ok(existsSync(join(target, 'skills', 'beta', 'SKILL.md')));
    assert.ok(!existsSync(join(target, 'skills', 'alpha', 'agents')));
    assert.match(readFileSync(join(target, 'skills', 'alpha', 'SKILL.md'), 'utf8'), /disable-model-invocation: true/);
    assert.doesNotMatch(readFileSync(join(target, 'skills', 'beta', 'SKILL.md'), 'utf8'), /disable-model-invocation/);
    assert.match(readFileSync(join(target, 'skills', 'UPSTREAM-pocock-LICENSE'), 'utf8'), /MIT License/);
    assert.match(readFileSync(join(target, 'skills', 'UPSTREAM-pocock.md'), 'utf8'), new RegExp(`Pinned SHA: ${sha}`));
    assert.match(r.stdout, /alpha: new/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('--dry-run reports but writes nothing', () => {
  const { base, target, sha, env } = setup();
  try {
    const r = run(env, '--dry-run', sha);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /dry-run/);
    assert.ok(!existsSync(join(target, 'skills', 'alpha')));
    assert.ok(!existsSync(join(target, 'skills', 'UPSTREAM-pocock-LICENSE')));
    assert.match(readFileSync(join(target, 'skills', 'UPSTREAM-pocock.md'), 'utf8'), /Pinned SHA: none/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('a patch that does not apply fails and writes nothing', () => {
  const { base, target, sha, env } = setup(BAD_PATCH);
  try {
    const r = run(env, sha);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /patch/i);
    assert.ok(!existsSync(join(target, 'skills', 'alpha')));
    assert.ok(!existsSync(join(target, 'skills', 'beta')));
    assert.ok(!existsSync(join(target, 'skills', 'UPSTREAM-pocock-LICENSE')));
    assert.match(readFileSync(join(target, 'skills', 'UPSTREAM-pocock.md'), 'utf8'), /Pinned SHA: none/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('an unknown SHA fails', () => {
  const { base, env } = setup();
  try {
    const r = run(env, 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef');
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /unknown commit/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('a skill missing upstream fails and writes nothing', () => {
  const { base, target, sha, env } = setup();
  try {
    const r = run({ ...env, POCOCK_SKILLS: 'alpha ghost' }, sha);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /ghost/);
    assert.ok(!existsSync(join(target, 'skills', 'alpha')));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('missing or malformed SHA argument fails with usage', () => {
  const { base, env } = setup();
  try {
    const none = run(env);
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /usage/i);
    const bad = run(env, 'not-a-sha!');
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /usage/i);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

function assertNothingWritten(target) {
  assert.ok(!existsSync(join(target, 'skills', 'alpha')));
  assert.ok(!existsSync(join(target, 'skills', 'beta')));
  assert.ok(!existsSync(join(target, 'skills', 'UPSTREAM-pocock-LICENSE')));
}

test('upstream without a LICENSE fails and writes nothing', () => {
  const { base, target, sha, env } = setup(GOOD_PATCH, { license: false });
  try {
    const r = run(env, sha);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /LICENSE/);
    assertNothingWritten(target);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('a manifest without a Pinned SHA line fails and writes nothing', () => {
  const { base, target, sha, env } = setup(GOOD_PATCH, { manifest: 'no pin here\n' });
  try {
    const r = run(env, sha);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Pinned SHA/);
    assertNothingWritten(target);
    assert.equal(readFileSync(join(target, 'skills', 'UPSTREAM-pocock.md'), 'utf8'), 'no pin here\n');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('an invalid skill name is rejected', () => {
  const { base, target, sha, env } = setup();
  try {
    const r = run({ ...env, POCOCK_SKILLS: 'alpha ../x' }, sha);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /invalid skill name/);
    assertNothingWritten(target);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

function newDirs(target) {
  return readdirSync(join(target, 'skills')).filter((n) => /^\..*\.new$/.test(n));
}

test('a patch whose change is already in upstream fails instead of reversing', () => {
  const { base, target, env } = setup();
  try {
    const upstream = env.POCOCK_SKILLS_REPO;
    writeFileSync(
      join(upstream, 'skills', 'engineering', 'alpha', 'SKILL.md'),
      '---\nname: alpha\ndescription: A\ndisable-model-invocation: true\n---\n',
    );
    git(upstream, 'commit', '-q', '-am', 'already patched');
    const patched = git(upstream, 'rev-parse', 'HEAD');
    const r = run(env, patched);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /patch/i);
    assertNothingWritten(target);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('no .*.new staging directories are left after success, failure or dry-run', () => {
  const ok = setup();
  const bad = setup(BAD_PATCH);
  try {
    assert.equal(run(ok.env, '--dry-run', ok.sha).status, 0);
    assert.deepEqual(newDirs(ok.target), []);
    assert.equal(run(ok.env, ok.sha).status, 0);
    assert.deepEqual(newDirs(ok.target), []);
    assert.notEqual(run(bad.env, bad.sha).status, 0);
    assert.deepEqual(newDirs(bad.target), []);
  } finally {
    rmSync(ok.base, { recursive: true, force: true });
    rmSync(bad.base, { recursive: true, force: true });
  }
});

test('a missing manifest warns, still syncs, and is not created', () => {
  const { base, target, sha, env } = setup();
  try {
    const manifest = join(target, 'skills', 'UPSTREAM-pocock.md');
    rmSync(manifest);
    const r = run(env, sha);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /manifest/i);
    assert.ok(!existsSync(manifest));
    assert.ok(existsSync(join(target, 'skills', 'alpha', 'SKILL.md')));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('--dry-run reports file differences for an existing skill and leaves it unchanged', () => {
  const { base, target, sha, env } = setup();
  try {
    mkdirSync(join(target, 'skills', 'alpha'), { recursive: true });
    const file = join(target, 'skills', 'alpha', 'SKILL.md');
    writeFileSync(file, 'old local content\n');
    const r = run(env, '--dry-run', sha);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /alpha: \d+ file difference\(s\)/);
    assert.equal(readFileSync(file, 'utf8'), 'old local content\n');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
