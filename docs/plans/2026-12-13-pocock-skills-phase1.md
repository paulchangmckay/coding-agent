# Pocock Skills Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Import seven upstream skills into `skills/` with a repeatable, patch-applying sync script, a manifest and the MIT notice.

**Architecture:** `scripts/sync-pocock-skills.sh` clones upstream at a pinned SHA, stages the listed skills (dropping `agents/`), applies unified-diff patches from `scripts/pocock-patches/`, prints a summary, then replaces the skill folders. A one-time commit renames the glossary files in the local skills. Node tests cover the script and the imported skills.

**Tech Stack:** bash, `git`, `patch`, `node:test` (run by `npm test`), `shellcheck`.

## Global Constraints

- Spec: `docs/specs/2026-12-12-pocock-skills-phase1-design.md` (amended 2026-12-13).
- Upstream repo `https://github.com/mattpocock/skills`, pinned commit `dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf`. Upstream path of each skill: `skills/engineering/<name>/`.
- Skills imported: `wizard prototype improve-codebase-architecture wayfinder setup-matt-pocock-skills pr research`.
- `agents/` folders are not imported.
- The script writes only under `skills/`. It never touches `settings.json`.
- No absolute user paths in tracked files. Use `$SCRATCH` (from `mktemp -d`) in commands.
- Every commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Work only inside the worktree. Use relative paths. Check `pwd` and `git branch --show-current` (expect `worktree-pocock-skills-phase1`) before every commit.

## File map

| File | Action | Responsibility |
|------|--------|----------------|
| `skills/domain-modeling/SKILL.md` | modify | glossary rename |
| `skills/domain-modeling/CONTEXT-FORMAT.md` | rename to `GLOSSARY-FORMAT.md`, modify | glossary rename |
| `skills/codebase-design/DESIGN-IT-TWICE.md` | modify | glossary rename |
| `skills/process-routing/SKILL.md` | modify | glossary rename |
| `scripts/sync-pocock-skills.sh` | create | the sync script |
| `scripts/sync-pocock-skills.test.js` | create | script tests (fixture repo) |
| `scripts/pocock-patches/*.patch` | create | three patches for imported skills |
| `skills/UPSTREAM-pocock.md` | create | manifest |
| `skills/UPSTREAM-pocock-LICENSE` | created by script | upstream MIT notice |
| `scripts/pocock-skills.check.test.js` | create | frontmatter and link checks on imported skills |
| `skills/<7 imported>/` | created by script | the skills |
| `package.json` | modify | `lint:sh` covers `scripts/*.sh` |
| `docs/specs/2026-12-12-pocock-skills-phase1-design.md` | modify | pin SHA |

---

### Task 1: Glossary rename (one-time commit)

**Files:**
- Modify: `skills/domain-modeling/SKILL.md`, `skills/codebase-design/DESIGN-IT-TWICE.md`, `skills/process-routing/SKILL.md`
- Rename: `skills/domain-modeling/CONTEXT-FORMAT.md` to `skills/domain-modeling/GLOSSARY-FORMAT.md`

**Interfaces:**
- Produces: no `CONTEXT.md`, `CONTEXT-MAP.md` or `CONTEXT-FORMAT.md` string left in the three local skills. Later tasks rely on this so the imported skills and `domain-modeling` agree on `GLOSSARY.md`.

- [ ] **Step 1: Run the check that must fail now**

```bash
grep -rnE 'CONTEXT(-FORMAT|-MAP)?\.md' skills/domain-modeling skills/codebase-design skills/process-routing
```

Expected: many lines, exit 0 (this is the "red" state).

- [ ] **Step 2: Rename and rewrite**

```bash
git mv skills/domain-modeling/CONTEXT-FORMAT.md skills/domain-modeling/GLOSSARY-FORMAT.md
sed -i '' -E 's/CONTEXT-FORMAT\.md/GLOSSARY-FORMAT.md/g; s/CONTEXT-MAP\.md/GLOSSARY-MAP.md/g; s/CONTEXT\.md/GLOSSARY.md/g' \
  skills/domain-modeling/SKILL.md \
  skills/domain-modeling/GLOSSARY-FORMAT.md \
  skills/codebase-design/DESIGN-IT-TWICE.md \
  skills/process-routing/SKILL.md
```

(`sed -i ''` is the macOS form.)

- [ ] **Step 3: Run the check, expect it to pass**

```bash
grep -rnE 'CONTEXT(-FORMAT|-MAP)?\.md' skills/domain-modeling skills/codebase-design skills/process-routing; echo "exit=$?"
```

Expected: no matches, `exit=1`.

- [ ] **Step 4: Check the rewritten text reads right**

```bash
git diff --stat
grep -n 'GLOSSARY' skills/process-routing/SKILL.md skills/codebase-design/DESIGN-IT-TWICE.md
head -3 skills/domain-modeling/GLOSSARY-FORMAT.md
```

Expected: 4 files changed (the rename shows as a rename). First line of the format file: `# GLOSSARY.md Format`.

- [ ] **Step 5: Commit**

```bash
git add -A skills/domain-modeling skills/codebase-design skills/process-routing
git commit -m "refactor(skills): rename CONTEXT.md to GLOSSARY.md in domain-modeling

Matches upstream naming so imported skills and domain-modeling agree.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Sync script, test-first

**Files:**
- Create: `scripts/sync-pocock-skills.test.js`, `scripts/sync-pocock-skills.sh`

**Interfaces:**
- Produces: `scripts/sync-pocock-skills.sh [--dry-run] <sha>`. Exit 0 on success, non-zero with a message on stderr on any failure. Environment overrides (used by tests, defaults in brackets):
  - `POCOCK_SKILLS_REPO` [`https://github.com/mattpocock/skills.git`]
  - `POCOCK_TARGET_ROOT` [repo root; must contain `skills/`]
  - `POCOCK_PATCH_DIR` [`scripts/pocock-patches`]
  - `POCOCK_SKILLS` [`wizard prototype improve-codebase-architecture wayfinder setup-matt-pocock-skills pr research`]
- Consumes: nothing from Task 1.
- Behaviour: patches are unified diffs with `a/<skill>/<file>` and `b/<skill>/<file>` paths (applied with `patch -p1` in the staging dir). Manifest line `Pinned SHA: <value>` in `skills/UPSTREAM-pocock.md` is rewritten when the file exists.

- [ ] **Step 1: Write the failing test**

Create `scripts/sync-pocock-skills.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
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

function setup(patchText = GOOD_PATCH) {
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
  writeFileSync(join(upstream, 'LICENSE'), 'MIT License\n\nCopyright (c) test\n');
  execFileSync('git', ['init', '-q', upstream]);
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-q', '-m', 'initial');
  const sha = git(upstream, 'rev-parse', 'HEAD');

  writeFileSync(join(target, 'skills', 'UPSTREAM-pocock.md'), 'Pinned SHA: none\n');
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
```

- [ ] **Step 2: Run it, expect failure**

```bash
node --test scripts/sync-pocock-skills.test.js
```

Expected: all 6 tests fail (script does not exist, so `bash` exits 127).

- [ ] **Step 3: Write the script**

Create `scripts/sync-pocock-skills.sh`:

```bash
#!/usr/bin/env bash
# Sync selected skills from github.com/mattpocock/skills (MIT) into skills/.
# usage: sync-pocock-skills.sh [--dry-run] <commit-sha>
#
# Clones upstream, checks out <commit-sha>, stages the listed skills (without
# agents/), applies scripts/pocock-patches/*.patch, prints a summary, then
# replaces skills/<name>/ for each listed skill. Writes only under skills/.
# Env overrides (for tests): POCOCK_SKILLS_REPO, POCOCK_TARGET_ROOT,
# POCOCK_PATCH_DIR, POCOCK_SKILLS (space-separated names).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${POCOCK_TARGET_ROOT:-$(cd "$SCRIPT_DIR/.." && pwd)}"
REPO="${POCOCK_SKILLS_REPO:-https://github.com/mattpocock/skills.git}"
PATCH_DIR="${POCOCK_PATCH_DIR:-$SCRIPT_DIR/pocock-patches}"
read -r -a SKILLS <<<"${POCOCK_SKILLS:-wizard prototype improve-codebase-architecture wayfinder setup-matt-pocock-skills pr research}"
MANIFEST="$ROOT/skills/UPSTREAM-pocock.md"

die() { printf 'sync-pocock-skills: %s\n' "$1" >&2; exit 1; }
usage() { printf 'usage: sync-pocock-skills.sh [--dry-run] <commit-sha>\n' >&2; exit 2; }

DRY_RUN=0
SHA=""
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    -*) usage ;;
    *) [[ -z "$SHA" ]] || usage; SHA="$arg" ;;
  esac
done
[[ "$SHA" =~ ^[0-9a-f]{7,40}$ ]] || usage
[[ -d "$ROOT/skills" ]] || die "no skills/ directory under $ROOT"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
UP="$TMP/up"
STAGE="$TMP/stage"

git clone -q "$REPO" "$UP" || die "clone failed: $REPO"
git -C "$UP" checkout -q "$SHA" || die "unknown commit: $SHA"
FULL_SHA="$(git -C "$UP" rev-parse HEAD)"

mkdir -p "$STAGE"
for s in "${SKILLS[@]}"; do
  src="$UP/skills/engineering/$s"
  [[ -f "$src/SKILL.md" ]] || die "skill not found upstream at $SHA: $s"
  cp -Rp "$src" "$STAGE/$s"
  rm -rf "$STAGE/$s/agents"
done

shopt -s nullglob
for p in "$PATCH_DIR"/*.patch; do
  patch -p1 -s --no-backup-if-mismatch -d "$STAGE" <"$p" || die "patch failed to apply: $(basename "$p")"
done
shopt -u nullglob

printf 'upstream %s\n' "$FULL_SHA"
for s in "${SKILLS[@]}"; do
  dst="$ROOT/skills/$s"
  if [[ ! -d "$dst" ]]; then
    printf '  %s: new (%s files)\n' "$s" "$(find "$STAGE/$s" -type f | wc -l | tr -d ' ')"
  else
    n="$(diff -rq "$STAGE/$s" "$dst" | wc -l | tr -d ' ')" || true
    printf '  %s: %s file difference(s)\n' "$s" "$n"
  fi
done

if (( DRY_RUN )); then
  printf 'dry-run: nothing written\n'
  exit 0
fi

for s in "${SKILLS[@]}"; do
  rm -rf "${ROOT:?}/skills/${s:?}"
  cp -Rp "$STAGE/$s" "$ROOT/skills/$s"
done
cp "$UP/LICENSE" "$ROOT/skills/UPSTREAM-pocock-LICENSE"

if [[ -f "$MANIFEST" ]]; then
  sed "s/^Pinned SHA:.*/Pinned SHA: $FULL_SHA/" "$MANIFEST" >"$MANIFEST.new" && mv "$MANIFEST.new" "$MANIFEST"
fi
printf 'synced %s skill(s) at %s\n' "${#SKILLS[@]}" "$FULL_SHA"
```

```bash
chmod +x scripts/sync-pocock-skills.sh
```

- [ ] **Step 4: Run tests, expect pass**

```bash
node --test scripts/sync-pocock-skills.test.js
```

Expected: 6 passing.

- [ ] **Step 5: Static checks**

```bash
bash -n scripts/sync-pocock-skills.sh && shellcheck scripts/sync-pocock-skills.sh; echo "exit=$?"
```

Expected: `exit=0`, no shellcheck output. Fix any finding before moving on.

- [ ] **Step 6: Commit**

```bash
git add scripts/sync-pocock-skills.sh scripts/sync-pocock-skills.test.js
git commit -m "feat(scripts): add sync-pocock-skills with fixture-repo tests

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Patches, manifest, import, and lint

**Files:**
- Create: `scripts/pocock-patches/01-pr-closes.patch`, `02-pr-manual.patch`, `03-setup-claude-md-guard.patch`, `skills/UPSTREAM-pocock.md`, `scripts/pocock-skills.check.test.js`
- Create via script: `skills/{wizard,prototype,improve-codebase-architecture,wayfinder,setup-matt-pocock-skills,pr,research}/`, `skills/UPSTREAM-pocock-LICENSE`
- Modify: `package.json` (`lint:sh`), `docs/specs/2026-12-12-pocock-skills-phase1-design.md`

**Interfaces:**
- Consumes: Task 2 script and its env overrides; Task 1 (no `CONTEXT.md` references in local skills).
- Produces: seven imported skills, each `SKILL.md` with `name` equal to its folder name.

- [ ] **Step 1: Write the failing check test**

Create `scripts/pocock-skills.check.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILLS_DIR = fileURLToPath(new URL('../skills/', import.meta.url));
const IMPORTED = [
  'wizard', 'prototype', 'improve-codebase-architecture', 'wayfinder',
  'setup-matt-pocock-skills', 'pr', 'research',
];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

for (const name of IMPORTED) {
  test(`${name}: frontmatter name matches folder and description exists`, () => {
    const text = readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8');
    const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(fm, 'frontmatter block missing');
    assert.match(fm[1], new RegExp(`^name: ${name}$`, 'm'));
    assert.match(fm[1], /^description: ./m);
  });

  test(`${name}: relative markdown links resolve`, () => {
    for (const file of walk(join(SKILLS_DIR, name)).filter((f) => f.endsWith('.md'))) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/\]\((\.\/)?([^)#:\s]+\.(?:md|sh))\)/g)) {
        const target = resolve(dirname(file), m[2]);
        assert.ok(existsSync(target), `${file} links to missing ${m[2]}`);
      }
    }
  });

  test(`${name}: no agents/ folder`, () => {
    assert.ok(!existsSync(join(SKILLS_DIR, name, 'agents')));
  });
}

test('manifest, licence and wizard template are present', () => {
  assert.ok(existsSync(join(SKILLS_DIR, 'UPSTREAM-pocock.md')));
  assert.match(readFileSync(join(SKILLS_DIR, 'UPSTREAM-pocock-LICENSE'), 'utf8'), /MIT License/);
  assert.ok(statSync(join(SKILLS_DIR, 'wizard', 'template.sh')).mode & 0o111, 'template.sh not executable');
});

test('pr is manual-only and carries Closes', () => {
  const text = readFileSync(join(SKILLS_DIR, 'pr', 'SKILL.md'), 'utf8');
  assert.match(text, /^disable-model-invocation: true$/m);
  assert.match(text, /Closes #<N>/);
});

test('research stays model-invocable (wayfinder calls it)', () => {
  const text = readFileSync(join(SKILLS_DIR, 'research', 'SKILL.md'), 'utf8');
  assert.doesNotMatch(text, /disable-model-invocation/);
});

test('setup skill carries the ~/.claude CLAUDE.md guard', () => {
  const text = readFileSync(join(SKILLS_DIR, 'setup-matt-pocock-skills', 'SKILL.md'), 'utf8');
  assert.match(text, /worktree and PR flow/);
});
```

- [ ] **Step 2: Run, expect failure**

```bash
node --test scripts/pocock-skills.check.test.js
```

Expected: failures (ENOENT, skills not imported yet).

- [ ] **Step 3: Pull raw upstream copies and generate the three patches**

```bash
SCRATCH="$(mktemp -d)"; echo "$SCRATCH"
mkdir -p "$SCRATCH/target/skills" "$SCRATCH/nopatch"
POCOCK_TARGET_ROOT="$SCRATCH/target" POCOCK_PATCH_DIR="$SCRATCH/nopatch" \
  scripts/sync-pocock-skills.sh dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf
cp -Rp "$SCRATCH/target/skills" "$SCRATCH/orig"
cp -Rp "$SCRATCH/target/skills" "$SCRATCH/new"
```

Expected: output ends `synced 7 skill(s) at dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf`.

Apply the intended edits to `$SCRATCH/new` only:

```bash
SCRATCH="$SCRATCH" python3 - <<'EOF'
import os
root = os.path.join(os.environ["SCRATCH"], "new")

def edit(rel, old, new):
    path = os.path.join(root, rel)
    s = open(path).read()
    assert s.count(old) == 1, (rel, old[:40], s.count(old))
    open(path, "w").write(s.replace(old, new, 1))

# 01 pr-closes
edit("pr/SKILL.md",
     "<optional: potential ramifications of merge>\n```",
     "<optional: potential ramifications of merge>\n\nCloses #<N> <only when an issue was filed; omit otherwise>\n```")
# 02 pr-manual
edit("pr/SKILL.md",
     'description: "Use when writing a PR body."\n',
     'description: "Use when writing a PR body."\ndisable-model-invocation: true\n')
# 03 setup-claude-md-guard
edit("setup-matt-pocock-skills/SKILL.md",
     "Never create `AGENTS.md` when `CLAUDE.md` already exists (or vice versa); always edit the one that's already there.\n",
     "Never create `AGENTS.md` when `CLAUDE.md` already exists (or vice versa); always edit the one that's already there.\n\n"
     "In the `~/.claude` repo itself, `main` is protected: make the CLAUDE.md edit on a worktree branch and land it through the worktree and PR flow. Never edit it directly on `main`.\n")
EOF
```

Expected: no output, no assertion error. Because `pr` gets two edits in one file, generate the patches in this order and apply them in sequence. Patch 02 is made against the result of patch 01, so write the diffs as follows:

```bash
mkdir -p scripts/pocock-patches
# 01: only the Closes edit. Rebuild an intermediate copy of pr/SKILL.md from orig.
mkdir -p "$SCRATCH/mid/pr"
cp "$SCRATCH/orig/pr/SKILL.md" "$SCRATCH/mid/pr/SKILL.md"
python3 - "$SCRATCH/mid/pr/SKILL.md" <<'EOF'
import sys
p = sys.argv[1]
s = open(p).read()
old = "<optional: potential ramifications of merge>\n```"
assert s.count(old) == 1
open(p, "w").write(s.replace(old, "<optional: potential ramifications of merge>\n\nCloses #<N> <only when an issue was filed; omit otherwise>\n```", 1))
EOF
diff -u --label a/pr/SKILL.md --label b/pr/SKILL.md "$SCRATCH/orig/pr/SKILL.md" "$SCRATCH/mid/pr/SKILL.md" > scripts/pocock-patches/01-pr-closes.patch || true
diff -u --label a/pr/SKILL.md --label b/pr/SKILL.md "$SCRATCH/mid/pr/SKILL.md" "$SCRATCH/new/pr/SKILL.md" > scripts/pocock-patches/02-pr-manual.patch || true
diff -u --label a/setup-matt-pocock-skills/SKILL.md --label b/setup-matt-pocock-skills/SKILL.md \
  "$SCRATCH/orig/setup-matt-pocock-skills/SKILL.md" "$SCRATCH/new/setup-matt-pocock-skills/SKILL.md" \
  > scripts/pocock-patches/03-setup-claude-md-guard.patch || true
wc -l scripts/pocock-patches/*.patch
```

Expected: three non-empty patch files. Check that `02` shows only the added `disable-model-invocation: true` line and `01` only the `Closes` lines:

```bash
grep -E '^[+-][^+-]' scripts/pocock-patches/*.patch
```

Expected: 01 shows two `+` lines (a blank line and the Closes line); 02 shows one `+` line; 03 shows two `+` lines.

- [ ] **Step 4: Create the manifest**

Create `skills/UPSTREAM-pocock.md`:

```markdown
# Upstream: Matt Pocock skills

Source: https://github.com/mattpocock/skills (MIT, see `UPSTREAM-pocock-LICENSE`)
Pinned SHA: none

Update with `scripts/sync-pocock-skills.sh --dry-run <sha>`, read the summary and the upstream diff, then run it without `--dry-run`. The script replaces each imported skill folder, so commit local edits to imported skills as patches in `scripts/pocock-patches/`, never by hand.

## Imported skills (Phase 1)

`wizard`, `prototype`, `improve-codebase-architecture`, `wayfinder`, `setup-matt-pocock-skills`, `pr`, `research`. Upstream `agents/` folders (Codex metadata) are not imported.

## Local patches

| Patch | Effect |
|-------|--------|
| `01-pr-closes.patch` | `pr` template gains a `Closes #<N>` line |
| `02-pr-manual.patch` | `pr` becomes manual-only (`disable-model-invocation: true`) |
| `03-setup-claude-md-guard.patch` | `setup-matt-pocock-skills` notes that CLAUDE.md edits in `~/.claude` go through the worktree and PR flow |

## Local changes outside the sync

`domain-modeling` uses `GLOSSARY.md`, `GLOSSARY-MAP.md` and `GLOSSARY-FORMAT.md`, matching upstream.

## Invocation settings

Manual-only upstream: `setup-matt-pocock-skills`, `improve-codebase-architecture`, `wayfinder`. Manual-only by patch: `pr`. Model-invocable: `wizard`, `prototype`, `research`. `research` must stay model-invocable: wayfinder subagents call it through the Skill tool.

## Known gaps (referenced upstream, not imported)

`to-spec`, `implement`, `triage`, `retro`, `grill-with-docs`, `diagnosing-bugs`, `code-review` (Pocock's two-axis version, not the built-in), `to-tickets`, `implement-spec`, `ask-matt`, `tdd`. Phase 2 covers `to-tickets`, `implement-spec`, `ask-matt` and `tdd`.

## Overlap note

`pr` overlaps lightly with `requesting-code-review`. It stays manual so default PR flows do not change.
```

- [ ] **Step 5: Dry-run against the real repo, then import**

```bash
scripts/sync-pocock-skills.sh --dry-run dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf
```

Expected: 7 lines `<skill>: new (N files)` then `dry-run: nothing written`.

```bash
scripts/sync-pocock-skills.sh dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf
grep '^Pinned SHA' skills/UPSTREAM-pocock.md
ls skills/wizard skills/research
```

Expected: `synced 7 skill(s) at dc4eb4d...`; `Pinned SHA: dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf`; wizard lists `SKILL.md template.sh`; research lists `SKILL.md`.

- [ ] **Step 6: Update `lint:sh` and the spec**

```bash
sed -i '' 's#"lint:sh": "shellcheck hooks/\*.sh"#"lint:sh": "shellcheck hooks/*.sh scripts/*.sh"#' package.json
sed -i '' 's/commit `f72828b1963140a33111a18bb3c4c64ebac305bc`/commit `dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf` (reviewed at `f72828b`; the 15 later commits only reword five lines in imported files)/' docs/specs/2026-12-12-pocock-skills-phase1-design.md
grep -n 'lint:sh' package.json
grep -n 'dc4eb4d' docs/specs/2026-12-12-pocock-skills-phase1-design.md
```

Expected: `lint:sh` line shows `shellcheck hooks/*.sh scripts/*.sh`; spec line shows the new SHA.

- [ ] **Step 7: Run all checks**

```bash
node --test scripts/sync-pocock-skills.test.js scripts/pocock-skills.check.test.js
npm run lint:sh
test -x skills/wizard/template.sh && echo "template.sh executable"
grep -rnE 'TBD|TODO|implement later' scripts/pocock-patches skills/UPSTREAM-pocock.md; echo "placeholder-grep exit=$?"
git status --short | grep -v '^??' | grep -vE 'skills/|scripts/|docs/|package.json' ; echo "stray-check done"
```

Expected: all tests pass; `lint:sh` exits 0 (if shellcheck flags the existing `hooks/*.sh`, record the failures, confirm they are pre-existing with `git stash`-free means such as running on `main`'s copy, and report them rather than fixing unrelated hooks); `template.sh executable`; placeholder grep exit 1; no stray files listed.

If a link-check test fails because an upstream skill links to a file upstream also lacks, note it in the manifest's Known gaps and narrow that one assertion only after reading the failing link. Do not loosen the regex otherwise.

- [ ] **Step 8: Commit**

```bash
git add scripts/pocock-patches scripts/pocock-skills.check.test.js skills package.json docs/specs
git commit -m "feat(skills): import Pocock phase 1 skills at dc4eb4d

wizard, prototype, improve-codebase-architecture, wayfinder,
setup-matt-pocock-skills, pr, research. Patches and manifest recorded.

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Final verification and PR

**Files:** none changed.

**Interfaces:** consumes everything above.

- [ ] **Step 1: Full verification (skill `verification-before-completion`)**

```bash
npm test 2>&1 | tail -15
git log --oneline main..HEAD
git diff --stat main...HEAD | tail -5
```

Expected: no new test failures versus `main` (report any pre-existing failures separately); 6 commits ahead (spec, spec amend, plan, rename, script, import).

- [ ] **Step 2: Real dry-run still clean**

```bash
scripts/sync-pocock-skills.sh --dry-run dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf
```

Expected: every skill reports `0 file difference(s)`.

- [ ] **Step 3: Request review, then PR**

Use `requesting-code-review`. Then push and open a PR whose body includes `Closes #<issue>` (the issue is filed by `github-issue-first`) and the manifest's known gaps. Ask the user before merging.

- [ ] **Step 4: After merge (next session)**

Run the acceptance checks from the spec: wayfinder research tickets can call `research`; `pr` is not offered to the model; `/domain-modeling` writes `GLOSSARY.md`.

---

## Self-review

1. **Spec coverage:** layout (Tasks 2, 3), rename (1), patches pr-closes, pr-manual, setup guard (3), manifest and licence (3), sync script with dry-run, fixture env override, writes only under `skills/` (2), tests incl. link and frontmatter (3), `lint:sh` (3), post-import acceptance (4). Decisions 1 to 10 map to tasks. SHA pin updated in spec (3).
2. **Placeholders:** none; the patches are generated from real files by commands shown.
3. **Names:** env vars `POCOCK_SKILLS_REPO`, `POCOCK_TARGET_ROOT`, `POCOCK_PATCH_DIR`, `POCOCK_SKILLS` match between script and test. Manifest key `Pinned SHA:` matches script sed and test regex.
4. **Non-happy paths traced:** `diff -rq` exit 1 handled with `|| true`; no patches present handled by `nullglob`; bad patch dies before any write (staging only); missing skill dies before any write; unknown SHA dies at checkout; `rm -rf` guarded with `${ROOT:?}`/`${s:?}`; `diff -u` exit 1 handled when generating patches.
5. **Known risk:** a patch whose context lines drift after an upstream update fails loudly (by design), and the fix is to regenerate it.
