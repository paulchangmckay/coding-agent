import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./block-dangerous-git.sh', import.meta.url));

function run(input, env = process.env) {
  return spawnSync('/bin/bash', [SCRIPT], { input, encoding: 'utf8', env });
}
const cmd = (command) => JSON.stringify({ tool_input: { command } });

const BLOCKED = [
  'git commit -n -m x', 'git commit -nm x', 'git commit -am x -n',
  'git commit --no-verify -m x', 'git commit --no-gpg-sign -m x', 'git -c commit.gpgsign=false commit -m x',
  'git branch -D x', 'git branch --delete --force x', 'git branch -d -f x', 'git branch -df x',
  'git clean -f', 'git clean -fd', 'git clean -df', 'git clean -xdf', 'git clean -fdx', 'git clean --force',
  'git checkout .', 'git checkout -- .', 'git restore .', 'git restore --staged --worktree .',
  'git reset --hard', 'git reset  --hard HEAD~1',
  'git push -f', 'git push origin main -f', 'git push --force', 'git push --force-with-lease',
  'git push origin +main', 'git push --mirror',
  'git stash clear',
  'git -C ../x push -f', 'git -c core.hooksPath=/dev/null commit -n -m x',
  'bash -c "git push -f"',
  // quoting tricks
  'git commit "-n" -m x', 'git push "-f"', "git push -''f", 'git push origin "+main"', "git push '--force'",
  // signing and hook-path overrides, any case
  'git -c commit.gpgSign=false commit -m x', 'git -c commit.gpgsign=0 commit -m x',
  'git -c commit.gpgsign=no commit -m x', 'git -c commit.GPGSIGN=off commit -m x',
  'git -c core.hooksPath=/dev/null commit -m x', 'git -ccore.hooksPath=/dev/null commit -m x',
  'git -c core.HooksPath=x commit -m x',
  // abbreviated long options
  'git commit -m x --no-veri', 'git commit -m x --no-v', 'git commit -m x --no-gpg', 'git commit -m x --no-g',
  // backslash-newline continuations
  'git push \\\n -f', 'git commit -m x \\\n --no-verify', 'git commit \\\n-n -m x',
];

const ALLOWED = [
  'git push origin feature/x', 'git commit -m "fix -f flag handling"', 'git clean -n', 'git clean --dry-run',
  'git branch -d merged', 'git checkout -b x', 'git checkout main', 'git restore file.txt', 'git stash list',
  'grep -n foo file', 'ls -f', 'git push origin x && grep -f list.txt log', 'git status; rm -f tmp.txt',
  'git branch -f x HEAD', 'git push -u origin feature/x', 'git commit --amend -m x', 'git log --oneline -n 5',
  'digit clean -f', 'git branch -d foo-f',
  'git commit --no-edit', 'git merge --no-edit main', 'git commit -m "don\'t stop"',
  'git commit --amend --no-edit', 'git push origin feature/x \\\n --set-upstream', 'git log --no-merges',
];

for (const c of BLOCKED) {
  test(`blocks: ${c}`, () => {
    const r = run(cmd(c));
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /^BLOCKED:/);
  });
}

for (const c of ALLOWED) {
  test(`allows: ${c}`, () => {
    const r = run(cmd(c));
    assert.equal(r.status, 0, r.stderr);
  });
}

test('blocks when the input is not valid JSON', () => {
  assert.equal(run('{bad').status, 2);
});

test('blocks when tool_input.command is missing', () => {
  assert.equal(run('{}').status, 2);
});

test('blocks when jq is not on the PATH', () => {
  const empty = mkdtempSync(join(tmpdir(), 'nojq-'));
  try {
    const r = run(cmd('ls'), { PATH: empty });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /jq is not installed/);
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});
