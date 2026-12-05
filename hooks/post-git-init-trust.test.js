import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./post-git-init-trust.js', import.meta.url));
let root, home, work;

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'gitinit-')));
  home = join(root, 'home');
  work = join(root, 'work');
  mkdirSync(join(home, '.claude'), { recursive: true });
  mkdirSync(work);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

// Simulates a finished `git init`: an empty repo on branch main.
function fakeInit(dir, branch = 'main') {
  mkdirSync(join(dir, '.git', 'refs', 'heads'), { recursive: true });
  writeFileSync(join(dir, '.git', 'HEAD'), `ref: refs/heads/${branch}\n`);
}

function run(command, { cwd = work, input } = {}) {
  const payload = input ?? JSON.stringify({ tool_input: { command }, cwd });
  return spawnSync('node', [SCRIPT], { input: payload, encoding: 'utf8', env: { ...process.env, HOME: home } });
}
const trustFile = () => join(home, '.claude', 'openwolf-trusted.local');
const trusted = () => (existsSync(trustFile()) ? readFileSync(trustFile(), 'utf8').split('\n').filter(Boolean) : []);

// [command, folder that `git init` created, cwd the hook sees]
const ADDS = [
  ['git init', () => work, () => work],
  ['git init -q', () => work, () => work],
  ['git init foo', () => join(work, 'foo'), () => work],
  ['git init "my proj"', () => join(work, 'my proj'), () => work],
  ['git init ~/p', () => join(home, 'p'), () => work],
  ['cd foo && git init', () => join(work, 'foo'), () => work],
  ['cd foo && git init', () => join(work, 'foo'), () => join(work, 'foo'), 'hook cwd already follows the cd'],
  ['mkdir -p foo && cd foo && git init', () => join(work, 'foo'), () => work],
  ['mkdir foo && git init foo', () => join(work, 'foo'), () => work],
];
for (const [command, target, hookCwd, note = ''] of ADDS) {
  test(`adds: ${command} ${note}`.trim(), () => {
    fakeInit(target());
    const r = run(command, { cwd: hookCwd() });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.deepEqual(trusted(), [target()]);
  });
}

const IGNORES = [
  'git clone https://example.com/x.git', 'git init --bare x; rm -rf y', 'git init $(echo x)',
  'git init x && rm -rf y', 'cd "$HOME/x" && git init', 'git init a b', 'echo git init', 'git init --bare',
];
for (const command of IGNORES) {
  test(`ignores: ${command}`, () => {
    fakeInit(work);
    fakeInit(join(work, 'x'));
    assert.equal(run(command).status, 0);
    assert.deepEqual(trusted(), []);
  });
}

test('a newline inside the path token adds nothing (trust-file injection)', () => {
  const hostile = join(root, 'hostile');
  fakeInit(hostile);
  mkdirSync(join(hostile, '.wolf'));
  const odd = [`x\n${hostile}\ny`, `x\r${hostile}`];
  for (const name of odd) fakeInit(join(work, name)); // the folder the token resolves to has a fresh .git
  for (const command of [`git init 'x\n${hostile}\ny'`, `cd 'x\n${hostile}\ny' && git init`, `git init "x\r${hostile}"`]) {
    assert.equal(run(command).status, 0);
    assert.deepEqual(trusted(), [], command);
  }
  assert.equal(run(`git init x\n${hostile}`).status, 0);
  assert.deepEqual(trusted(), []);
});

test('a failed or denied git init (no .git afterwards) adds nothing', () => {
  mkdirSync(join(work, 'foo'));
  run('git init foo');
  assert.deepEqual(trusted(), []);
});

test('does not add a folder that has .wolf/', () => {
  fakeInit(join(work, 'foo'));
  mkdirSync(join(work, 'foo', '.wolf'));
  run('git init foo');
  assert.deepEqual(trusted(), []);
});

test('does not add an existing repo that already has a commit', () => {
  fakeInit(work);
  writeFileSync(join(work, '.git', 'refs', 'heads', 'main'), '0123456789012345678901234567890123456789\n');
  run('git init');
  assert.deepEqual(trusted(), []);
});

test('does not add an existing repo whose commit is only in packed-refs', () => {
  fakeInit(work);
  writeFileSync(join(work, '.git', 'packed-refs'), '# pack-refs\n0123456789012345678901234567890123456789 refs/heads/main\n');
  run('git init');
  assert.deepEqual(trusted(), []);
});

test('does not add a repo whose HEAD is detached or unreadable', () => {
  fakeInit(work);
  writeFileSync(join(work, '.git', 'HEAD'), '0123456789012345678901234567890123456789\n');
  run('git init');
  assert.deepEqual(trusted(), []);
});

test('a quoted ~ is not expanded', () => {
  fakeInit(join(work, '~', 'p'));
  fakeInit(join(home, 'p'));
  run('git init "~/p"');
  assert.deepEqual(trusted(), [join(work, '~', 'p')]);
});

test('exits 0 on bad JSON and on missing fields', () => {
  assert.equal(run(null, { input: '{bad' }).status, 0);
  assert.equal(run(null, { input: '{}' }).status, 0);
  assert.deepEqual(trusted(), []);
});

test('importing the module does not run the hook', async () => {
  const m = await import('./post-git-init-trust.js');
  assert.equal(typeof m.initTargets, 'function');
});
