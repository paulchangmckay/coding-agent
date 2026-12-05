# Install Hardening (#2, #3) Implementation Plan

> **For agentic workers:** The orchestrator dispatches a builder to implement this plan task by task, test first (`test-driven-development`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `coding-agent` safe to install as `~/.claude`. The work is:
- shorten the allow list;
- make the git-safety hook fail closed and cover every listed bypass;
- run the OpenWolf cron gate only in trusted projects, with auto-trust on a fresh `git init`.

**Architecture:**
- The bash git hook keeps whole-string regex matching, but each pattern stays inside one shell segment.
- A new Node library, `hooks/lib/trusted-projects.js`, owns the trust file. The cron gate and a new PreToolUse hook, `hooks/pre-git-init-trust.js`, both use it.
- The rest is config and docs.

**Tech Stack:** Node 24 ESM, `node:test`, bash, `jq`, shellcheck, eslint (`eslint-plugin-security`).

**Spec:** `docs/specs/2026-12-04-install-hardening-design.md`. **Review changes after Tasks 1–6 are recorded in the spec's "Review fixes" section and supersede this plan where they differ** (the hook became `hooks/post-git-init-trust.js` on PostToolUse; test and lint allow rules moved to project scope). **Issues:** #2, #3. **Branch:** `feature/2-3-install-hardening` (it already holds the spec commits).

## Global Constraints
- Hooks load their scripts from `"$HOME/.claude/hooks/..."`. `$CLAUDE_PROJECT_DIR` is used only as data.
- No absolute user paths in tracked files (`.claude/rules/portable-repo.md`). Tests use temp folders and set `HOME`.
- Hooks never crash a session. A crash is caught and the hook exits 0. The exception is `block-dangerous-git.sh`, which fails closed (exit 2).
- Write stdout with `writeSync(1, …)`, not `console.log`, before `process.exit`. On macOS a pipe write from `console.log` can be lost on exit.
- Every commit goes through `.githooks/pre-commit` (`git config core.hooksPath .githooks`). Never use `--no-verify`.
- End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Before finishing: `node --test` passes in full, and so do `npm run lint` and `npm run lint:sh`.

---

### Task 1: Harden the git-safety hook

**Files:**
- Create: `hooks/block-dangerous-git.test.js`
- Modify: `hooks/block-dangerous-git.sh` (full replacement)
- Modify: `CLAUDE.md` (the §3a "Git safety" bullet)

**Interfaces:**
- **Input:** hook JSON on stdin with `.tool_input.command`.
- **Exit codes:** 2 blocks the command, with a `BLOCKED: …` line on stderr. 0 allows it.

- [ ] **Step 1: Write the failing test** — `hooks/block-dangerous-git.test.js`:

```js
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
];

const ALLOWED = [
  'git push origin feature/x', 'git commit -m "fix -f flag handling"', 'git clean -n', 'git clean --dry-run',
  'git branch -d merged', 'git checkout -b x', 'git checkout main', 'git restore file.txt', 'git stash list',
  'grep -n foo file', 'ls -f', 'git push origin x && grep -f list.txt log', 'git status; rm -f tmp.txt',
  'git branch -f x HEAD', 'git push -u origin feature/x', 'git commit --amend -m x', 'git log --oneline -n 5',
  'digit clean -f', 'git branch -d foo-f',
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
```

- [ ] **Step 2: Run the test and check it fails**

Run: `node --test hooks/block-dangerous-git.test.js`
Expected: FAIL. These cases fail:
- the `-n`, `--delete --force`, `-xdf`, `checkout -- .`, `+main`, `--mirror` and `stash clear` cases;
- `allows: git push origin x && grep -f list.txt log`;
- the three fail-closed tests.

- [ ] **Step 3: Replace `hooks/block-dangerous-git.sh`** with exactly this. The orchestrator tested it on macOS: 50/50 cases pass and shellcheck is clean.

```bash
#!/bin/bash
# Blocks destructive git commands. Exit 2 = block (stderr goes to Claude).
# Matching is on the whole command string, so `bash -c "..."` and heredoc
# text are caught too. Each pattern stays inside one shell segment ([^;&|]*).

block() {
  echo "BLOCKED: $1 The user has prevented you from doing this." >&2
  exit 2
}

command -v jq >/dev/null 2>&1 || block "jq is not installed, so the git safety hook cannot check this command."

INPUT=$(cat)
COMMAND=$(printf '%s' "$INPUT" | jq -er '.tool_input.command | strings' 2>/dev/null) \
  || block "the git safety hook could not read the command from its input."

S='[^;&|]*'                       # rest of one shell segment
SP='[[:space:]]'
GIT="(^|[^[:alnum:]_.-])git${SP}(${S}${SP})?"   # `git`, any global options, then the subcommand
END="(${SP}|\$|[;&|\"'])"            # end of a flag token

DANGEROUS_PATTERNS=(
  # Anywhere: hook and signing bypasses
  "--no-verify"
  "--no-gpg-sign"
  "commit\.gpgsign=false"
  # commit -n (alone or in a short-flag cluster)
  "${GIT}commit${S}${SP}-[[:alpha:]]*n[[:alpha:]]*${END}"
  # force push
  "${GIT}push${S}${SP}-[[:alpha:]]*f[[:alpha:]]*${END}"
  "${GIT}push${S}${SP}--force"
  "${GIT}push${S}${SP}--mirror"
  "${GIT}push${S}${SP}\+[^[:space:]]"
  # hard reset
  "${GIT}reset${S}${SP}--hard"
  # forced clean
  "${GIT}clean${S}${SP}-[[:alpha:]]*f[[:alpha:]]*${END}"
  "${GIT}clean${S}${SP}--force"
  # force-delete a branch
  "${GIT}branch${S}${SP}-[[:alpha:]]*D[[:alpha:]]*${END}"
  "${GIT}branch${S}${SP}-[[:alpha:]]*(df|fd)[[:alpha:]]*${END}"
  "${GIT}branch${S}${SP}(--delete|-d)${SP}(${S}${SP})?(--force|-f)${END}"
  "${GIT}branch${S}${SP}(--force|-f)${SP}(${S}${SP})?(--delete|-d)${END}"
  # discard the working tree
  "${GIT}checkout${S}${SP}(--${SP}+)?\.${END}"
  "${GIT}restore${S}${SP}\.${END}"
  # drop every stash
  "${GIT}stash${SP}+clear"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if printf '%s\n' "$COMMAND" | grep -qE -e "$pattern"; then
    block "'$COMMAND' matches dangerous pattern '$pattern'."
  fi
done

exit 0
```

- [ ] **Step 4: Run the tests and shellcheck**

Run: `node --test hooks/block-dangerous-git.test.js && shellcheck hooks/block-dangerous-git.sh`
Expected: all tests pass and shellcheck prints nothing.

- [ ] **Step 5: Update the CLAUDE.md §3a bullet.** Replace the whole "**Git safety:**" bullet with:

```markdown
- **Git safety:** `hooks/block-dangerous-git.sh` blocks force pushes (`-f`, `--force*`, `+ref`, `--mirror`), `reset --hard`, forced `clean`, force-deleting a branch, `checkout .`/`checkout -- .`, `restore .`, `stash clear`, `commit -n`, `--no-verify`, `--no-gpg-sign`. It fails closed when `jq` is missing. It matches the whole command, including heredoc and quoted text (write file content with the Write tool). It is pattern-based, so treat it as a guard, not a guarantee. Use a non-destructive equivalent (`git branch -f` + checkout; merge instead of rebase). Ask the user only if none exists.
```

- [ ] **Step 6: Commit**

```bash
git add hooks/block-dangerous-git.sh hooks/block-dangerous-git.test.js CLAUDE.md
git commit -m "fix(hooks): close git-safety bypasses and fail closed (#2)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Shorten the allow list and add a test script

**Files:**
- Modify: `settings.json` (`permissions.allow`)
- Modify: `package.json` (`scripts`)

**Interfaces:**
- **Produces:** `npm test`, which runs `node --test`. Later tasks use it.

- [ ] **Step 1: Write the failing check** (config, so a `jq` assertion replaces a unit test):

```bash
jq -e '
  (.permissions.allow | index("Bash(node:*)") == null) and
  (.permissions.allow | index("Bash(npm run:*)") == null) and
  (.permissions.allow | index("Bash(pnpm:*)") == null) and
  (.permissions.allow | index("Bash(cp:*)") == null) and
  (.permissions.allow | index("Bash(mv:*)") == null) and
  (.permissions.allow | index("Bash(node --test:*)") != null) and
  (.permissions.allow | index("Bash(npm test)") != null) and
  (.permissions.allow | index("Bash(npm run lint)") != null) and
  (.permissions.allow | index("Bash(npm run lint:sh)") != null)
' settings.json && jq -e '.scripts.test == "node --test"' package.json
```

- [ ] **Step 2: Run it and check it fails.** Expected: `false` and exit 1.

- [ ] **Step 3: Edit the files**
  - In `settings.json` `permissions.allow`:
    - remove `"Bash(npm run:*)"`, `"Bash(node:*)"`, `"Bash(cp:*)"`, `"Bash(mv:*)"`, `"Bash(pnpm:*)"`;
    - add `"Bash(node --test:*)"`, `"Bash(npm run lint)"`, `"Bash(npm run lint:sh)"`;
    - `"Bash(npm test:*)"` already exists: replace it with the exact `"Bash(npm test)"`.
  - Leave `deny` and `ask` unchanged.
  - In `package.json` `scripts`, add `"test": "node --test"`.
  - If the auto-mode classifier blocks the `settings.json` edit, stop and report the exact snippet back. Do not retry it reworded.

- [ ] **Step 4: Run the check and the suite**

Run: the Step 1 command, then `npm test`.
Expected: `true` twice, and all tests pass.

- [ ] **Step 5: Commit**

```bash
git add settings.json package.json
git commit -m "fix(settings): replace code-running allow rules with exact ones (#2)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Trusted-projects library

**Files:**
- Create: `hooks/lib/trusted-projects.js`
- Create: `hooks/lib/trusted-projects.test.js`
- Modify: `.gitignore` (add `/openwolf-trusted.local`)

**Interfaces (produces; Tasks 4 and 5 use these exactly):**
- `trustFilePath(): string` returns `<HOME>/.claude/openwolf-trusted.local`.
- `isTrusted(dir: string): boolean`
- `addTrusted(dir: string): boolean` is true when the folder is now trusted (added, or already listed) and false on error.
- `noticeDue(dir: string, now?: number): boolean` is true at most once per 24 h per realpath. It records the time in `<HOME>/.claude/hook-state/openwolf-untrusted-notice.json`.
- `HOME` is read through `os.homedir()` on every call, so tests can set `process.env.HOME`.

- [ ] **Step 1: Write the failing test** — `hooks/lib/trusted-projects.test.js`:

```js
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
```

- [ ] **Step 2: Run the test and check it fails**

Run: `node --test hooks/lib/trusted-projects.test.js`
Expected: FAIL with `Cannot find module … trusted-projects.js`.

- [ ] **Step 3: Write `hooks/lib/trusted-projects.js`**

```js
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
    .map(expandHome);
}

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
```

- [ ] **Step 4: Add the ignore entry.** Append `/openwolf-trusted.local` to `.gitignore` under the runtime-state entries.

- [ ] **Step 5: Run the tests and lint**

Run: `node --test hooks/lib/trusted-projects.test.js && npm run lint`
Expected: all tests pass. eslint may print `detect-non-literal-fs-filename` warnings, but no errors.

- [ ] **Step 6: Commit**

```bash
git add hooks/lib/trusted-projects.js hooks/lib/trusted-projects.test.js .gitignore
git commit -m "feat(hooks): trusted-projects library for the OpenWolf cron gate (#3)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Cron gate runs only in trusted projects

**Files:**
- Modify: `hooks/openwolf-cron-gate.js` (imports and `main()`)
- Modify: `hooks/openwolf-cron-gate.test.js` (the `withTmpProject` and `run` helpers, plus new tests)

**Interfaces:**
- **Consumes:** `isTrusted(dir)` and `noticeDue(dir, now?)` from `./lib/trusted-projects.js` (Task 3).
- **Produces:** on an untrusted skip, stdout is exactly one JSON line:
  `{"systemMessage":"OpenWolf cron skipped: <dir> is not in ~/.claude/openwolf-trusted.local"}`
  It is printed only when `noticeDue` is true; otherwise stdout is empty. The exit code is always 0.

- [ ] **Step 1: Check the hook docs.** Confirm in the current Claude Code hooks reference (https://code.claude.com/docs/en/hooks) that `systemMessage` in JSON stdout is shown to the user for `SessionStart` and `Stop` hooks at exit 0. If it isn't, stop and report back: the notice design needs another channel.

- [ ] **Step 2: Write the failing tests**
  - Change the helpers so every existing test runs with a temp `HOME` that trusts its project. `run` also exposes the temp home.
  - Then add three tests. The full new helper block and tests are below:

```js
// replaces the existing withTmpProject + run helpers
let currentHome = null;

function withTmpProject(fn, { trusted = true } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'cron-gate-test-'));
  const home = mkdtempSync(join(tmpdir(), 'cron-gate-home-'));
  mkdirSync(join(cwd, '.wolf'), { recursive: true });
  mkdirSync(join(home, '.claude'), { recursive: true });
  if (trusted) writeFileSync(join(home, '.claude', 'openwolf-trusted.local'), `${cwd}\n`);
  currentHome = home;
  try {
    fn(cwd, home);
  } finally {
    currentHome = null;
    rmSync(cwd, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
}

function run(mode, cwd, env = {}) {
  return spawnSync('node', [SCRIPT, mode, cwd], {
    input: '{}',
    encoding: 'utf8',
    env: { ...process.env, ...(currentHome ? { HOME: currentHome } : {}), ...env },
  });
}
```

```js
test('untrusted project with .wolf/ runs nothing', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'memory.md'), '# Memory\n\n## Session: 2026-01-01 00:00\nx\n');
    const { fakePath, counterPath } = makeCountingNoopCron(cwd);
    const r = run('memory-consolidation', cwd, { WOLF_CRON_CMD: fakePath });
    assert.equal(r.status, 0);
    assert.equal(readFileSync(counterPath, 'utf8'), '0');
    assert.equal(existsSync(join(cwd, '.wolf', '_gate-memory-consolidation.json')), false);
  }, { trusted: false });
});

test('untrusted skip shows a systemMessage once, then stays quiet', () => {
  withTmpProject((cwd) => {
    writeFileSync(join(cwd, '.wolf', 'cerebrum.md'), 'x');
    const first = run('cerebrum-reflection', cwd);
    const msg = JSON.parse(first.stdout.trim());
    assert.match(msg.systemMessage, /^OpenWolf cron skipped: .+ is not in ~\/\.claude\/openwolf-trusted\.local$/);
    const second = run('cerebrum-reflection', cwd);
    assert.equal(second.stdout, '');
  }, { trusted: false });
});

test('untrusted skip writes nothing inside the project', () => {
  withTmpProject((cwd) => {
    run('memory-consolidation', cwd);
    assert.deepEqual(readdirSync(join(cwd, '.wolf')), []);
  }, { trusted: false });
});
```

  Add `readdirSync` to the existing `node:fs` import. The test `no-ops when .wolf/ does not exist` stays as it is.

- [ ] **Step 3: Run the tests and check the new ones fail**

Run: `node --test hooks/openwolf-cron-gate.test.js`
Expected: the three new tests FAIL (the cron runs, and there is no `systemMessage`). The existing tests pass.

- [ ] **Step 4: Implement.** In `hooks/openwolf-cron-gate.js`:
  - add `writeSync` to the `node:fs` import;
  - add `import { isTrusted, noticeDue } from './lib/trusted-projects.js';`;
  - change `main()` to:

```js
function main() {
  try {
    const mode = process.argv[2];
    const cwd = process.argv[3] || process.cwd();
    readStdin();
    const wolfDir = path.join(cwd, '.wolf');
    if (!existsSync(wolfDir)) {
      process.exit(0);
    }
    if (!isTrusted(cwd)) {
      if (noticeDue(cwd)) {
        const systemMessage = `OpenWolf cron skipped: ${cwd} is not in ~/.claude/openwolf-trusted.local`;
        writeSync(1, `${JSON.stringify({ systemMessage })}\n`);
      }
      process.exit(0);
    }
    if (mode === 'memory-consolidation') {
      checkMemoryConsolidation(wolfDir);
    } else if (mode === 'cerebrum-reflection') {
      checkCerebrumReflection(wolfDir);
    }
  } catch (_) {
    // fail open — never let this hook block a session
  }
  process.exit(0);
}
```

- [ ] **Step 5: Run the tests**

Run: `node --test hooks/openwolf-cron-gate.test.js && npm run lint`
Expected: all tests pass (the 16 existing plus 3 new) and eslint shows no errors.

- [ ] **Step 6: Commit**

```bash
git add hooks/openwolf-cron-gate.js hooks/openwolf-cron-gate.test.js
git commit -m "fix(hooks): run the OpenWolf cron gate only in trusted projects (#3)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Auto-trust a fresh folder on `git init`

**Files:**
- Create: `hooks/pre-git-init-trust.js`
- Create: `hooks/pre-git-init-trust.test.js`
- Modify: `settings.json` (PreToolUse `Bash` entry: add the hook after `block-dangerous-git.sh`)

**Interfaces:**
- **Consumes:** `addTrusted(dir)` from `./lib/trusted-projects.js` (Task 3) and `readStdin()` from `../scripts/hook-input.js`.
- **Input:** hook JSON `{ tool_input: { command }, cwd }`.
- **Output:** always exit 0, with empty stdout.

- [ ] **Step 1: Write the failing test** — `hooks/pre-git-init-trust.test.js`:

```js
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./pre-git-init-trust.js', import.meta.url));
let root, home, work;

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'gitinit-')));
  home = join(root, 'home');
  work = join(root, 'work');
  mkdirSync(join(home, '.claude'), { recursive: true });
  mkdirSync(work);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function run(command, input) {
  const payload = input ?? JSON.stringify({ tool_input: { command }, cwd: work });
  return spawnSync('node', [SCRIPT], { input: payload, encoding: 'utf8', env: { ...process.env, HOME: home } });
}
const trustFile = () => join(home, '.claude', 'openwolf-trusted.local');
const trusted = () => (existsSync(trustFile()) ? readFileSync(trustFile(), 'utf8').split('\n').filter(Boolean) : []);

const ADDS = [
  ['git init', () => work],
  ['git init -q', () => work],
  ['git init foo', () => join(work, 'foo')],
  ['git init "my proj"', () => join(work, 'my proj')],
  ['git init ~/p', () => join(home, 'p')],
  ['cd foo && git init', () => join(work, 'foo')],
  ['mkdir -p foo && cd foo && git init', () => join(work, 'foo')],
  ['mkdir foo && git init foo', () => join(work, 'foo')],
];
for (const [command, expected] of ADDS) {
  test(`adds: ${command}`, () => {
    const r = run(command);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
    assert.deepEqual(trusted(), [expected()]);
  });
}

const IGNORES = [
  'git clone https://example.com/x.git', 'git init --bare x; rm -rf y', 'git init $(echo x)',
  'git init x && rm -rf y', 'cd "$HOME/x" && git init', 'git init a b', 'echo git init', 'git init --bare',
];
for (const command of IGNORES) {
  test(`ignores: ${command}`, () => {
    assert.equal(run(command).status, 0);
    assert.deepEqual(trusted(), []);
  });
}

test('does not add a folder that already has .git', () => {
  mkdirSync(join(work, '.git'));
  run('git init');
  assert.deepEqual(trusted(), []);
});

test('does not add a folder that already has .wolf/', () => {
  mkdirSync(join(work, 'foo', '.wolf'), { recursive: true });
  run('git init foo');
  assert.deepEqual(trusted(), []);
});

test('exits 0 on bad JSON and on missing fields', () => {
  assert.equal(run(null, '{bad').status, 0);
  assert.equal(run(null, '{}').status, 0);
  assert.deepEqual(trusted(), []);
});
```

- [ ] **Step 2: Run the test and check it fails**

Run: `node --test hooks/pre-git-init-trust.test.js`
Expected: FAIL. Every `adds:` case fails: the script doesn't exist, so the spawn exits 1.

- [ ] **Step 3: Write `hooks/pre-git-init-trust.js`.** The orchestrator prototyped the parser on these exact cases.

```js
#!/usr/bin/env node
// PreToolUse(Bash): when Claude runs `git init` on a fresh folder (no .git,
// no .wolf/), add that folder to the OpenWolf cron allowlist. Only plain forms
// are recognised; anything else adds nothing. Never blocks: always exit 0.
import path from 'node:path';
import os from 'node:os';
import { existsSync } from 'node:fs';
import { readStdin } from '../scripts/hook-input.js';
import { addTrusted } from './lib/trusted-projects.js';

// One path token: double-quoted (no $ ` \), single-quoted, or bare (no shell
// metacharacters, not starting with `-`).
const TOK = String.raw`(?:"[^"$\x60\\]+"|'[^']+'|[^\s;&|<>()$\x60"'\\-][^\s;&|<>()$\x60"'\\]*)`;
const QUIET = String.raw`(?:\s+(?:-q|--quiet))*`;
const MKDIR = String.raw`(?:mkdir(?:\s+-p)?\s+${TOK}\s*&&\s*)*`;
const FORMS = [
  new RegExp(String.raw`^\s*${MKDIR}git\s+init${QUIET}(?:\s+(?<dir>${TOK}))?${QUIET}\s*$`),
  new RegExp(String.raw`^\s*${MKDIR}cd\s+(?<dir>${TOK})\s*&&\s*git\s+init${QUIET}\s*$`),
];

function unquote(t) {
  return /^(["']).*\1$/.test(t) ? t.slice(1, -1) : t;
}

export function initTarget(command, cwd) {
  for (const re of FORMS) {
    const m = re.exec(command);
    if (!m) continue;
    if (!m.groups.dir) return path.resolve(cwd);
    let d = unquote(m.groups.dir);
    if (d === '~') d = os.homedir();
    else if (d.startsWith('~/')) d = path.join(os.homedir(), d.slice(2));
    return path.resolve(cwd, d);
  }
  return null;
}

function main() {
  try {
    const input = JSON.parse(readStdin() || '{}');
    const command = input?.tool_input?.command;
    const cwd = input?.cwd;
    if (typeof command !== 'string' || typeof cwd !== 'string') return;
    const target = initTarget(command, cwd);
    if (!target) return;
    if (existsSync(path.join(target, '.git')) || existsSync(path.join(target, '.wolf'))) return;
    addTrusted(target);
  } catch (_) {
    // never block a Bash call
  }
}

main();
process.exit(0);
```

- [ ] **Step 4: Run the tests**

Run: `node --test hooks/pre-git-init-trust.test.js && npm run lint`
Expected: all tests pass and eslint shows no errors.

- [ ] **Step 5: Register the hook.** In `settings.json`, the `PreToolUse` entry with `"matcher": "Bash"` gets a second hook in its `hooks` array:

```json
{
  "type": "command",
  "command": "node \"$HOME/.claude/hooks/pre-git-init-trust.js\""
}
```

Check it with:

```bash
jq -e '[.hooks.PreToolUse[] | select(.matcher=="Bash") | .hooks[].command] == ["bash \"$HOME/.claude/hooks/block-dangerous-git.sh\"", "node \"$HOME/.claude/hooks/pre-git-init-trust.js\""]' settings.json
```

Expected: `true`. If the auto-mode classifier blocks the edit, stop and report the snippet back.

- [ ] **Step 6: Commit**

```bash
git add hooks/pre-git-init-trust.js hooks/pre-git-init-trust.test.js settings.json
git commit -m "feat(hooks): auto-trust a fresh folder on git init (#3)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Docs and the upstream report

**Files:**
- Modify: `CLAUDE.md` (§3a, one new bullet after "Git safety")
- Modify: `README.md` (new section "Trusting a project for OpenWolf cron")
- Create: `docs/security/private/openwolf-context-files-traversal.md`

- [ ] **Step 1: Write the failing check**

```bash
grep -q 'openwolf-trusted.local' CLAUDE.md && grep -q 'openwolf-trusted.local' README.md && test -f docs/security/private/openwolf-context-files-traversal.md
```

Expected now: exit 1.

- [ ] **Step 2: Add a CLAUDE.md §3a bullet** directly after the "Git safety" bullet:

```markdown
- **OpenWolf cron gate:** `hooks/openwolf-cron-gate.js` runs only in `~/.claude` and in projects listed in `~/.claude/openwolf-trusted.local`; elsewhere it skips and tells the user once a day. A `git init` run through Claude on a fresh folder (no `.git`, no `.wolf/`) adds that folder automatically (`hooks/pre-git-init-trust.js`).
```

- [ ] **Step 3: Add a README section:**

````markdown
## Trusting a project for OpenWolf cron

The OpenWolf cron hook runs only in `~/.claude` and in projects listed in `~/.claude/openwolf-trusted.local` (one path per line; `#` starts a comment). A `git init` that Claude runs on a fresh folder adds it for you. To add a project yourself, run this from the project folder:

```bash
echo "$PWD" >> ~/.claude/openwolf-trusted.local
```

To find candidates, list the folders that already have OpenWolf set up:

```bash
find ~/Desktop -maxdepth 3 -type d -name .wolf -prune
```

Only add projects you created or fully trust: the hook runs that project's own `.wolf/cron-manifest.json`.
````

- [ ] **Step 4: Write the upstream report as a private draft.** Superseded by review: it lives in the gitignored `docs/security/private/` and is never committed. Do not file or send anything.

- [ ] **Step 5: Run the check and the content checks**

Run: the Step 1 command, then `grep -nE 'TBD|TODO|/Users/' CLAUDE.md README.md docs/security/private/openwolf-context-files-traversal.md`
Expected: exit 0 for the first command, and no output from the grep.

- [ ] **Step 6: Commit**

```bash
git add CLAUDE.md README.md
git commit -m "docs: trusted-project gate, README how-to, openwolf traversal report (#3)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Final verification (builder runs it, then the orchestrator re-runs it)

```bash
npm test
npm run lint
npm run lint:sh
gitleaks detect --no-banner
git grep -n '/Users/' -- ':!docs/specs' ':!docs/plans' || echo "no absolute user paths"
```

Expected: all tests pass, there are no lint errors, gitleaks finds no leaks, and the last command prints `no absolute user paths`.

Report back:
- commit SHAs;
- test counts (before and after);
- whether `systemMessage` was confirmed in the docs;
- the real openwolf file and line for `context_files`;
- any step that deviated from this plan.
