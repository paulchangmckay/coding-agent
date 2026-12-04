# Port CLAUDE.md from agent-os-ultra: Implementation Plan

> **For agentic workers:** The orchestrator dispatches a builder to implement this plan task by task, test first (`test-driven-development`). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Copy agent-os-ultra's `CLAUDE.md` and everything it depends on into `coding-agent`, trimmed to the decisions in the spec.

**Architecture:** A one-time copy from a pinned source commit, followed by scripted edits. Each task copies one layer (hygiene, hooks, skills, `CLAUDE.md`, settings, OpenWolf), then proves it with a check that fails before the copy and passes after. No hook code changes.

**Tech Stack:** bash, Python 3 (edit scripts only), Node 24 (`node --test`), npm (eslint, js-tiktoken), gitleaks, openwolf 1.0.4, gh.

## Global Constraints
- Spec: `docs/specs/2026-12-03-port-claude-md-design.md`. Every task implicitly includes its Decisions table.
- Source: `SRC=$HOME/Desktop/old_remote` at commit `08ca385` (agent-os-ultra `main`). Stop if `git -C "$SRC" rev-parse --short HEAD` is not `08ca385` or `git -C "$SRC" status --porcelain` is not empty.
- Destination: `DST=$HOME/Desktop/coding-agent`, branch `port-claude-md`. This clone holds no other work, so it is the isolated workspace; no extra worktree.
- agent-os-ultra and the live `~/.claude` are never written to.
- Copy symlinks as real files (`cp -RL`). No symlink may exist under `$DST/skills`.
- No tracked file may contain `/Users/`.
- Hook commands load scripts from `"$HOME/.claude/hooks/..."`; `$CLAUDE_PROJECT_DIR` is data only.
- `worktree-repo-guard` is not copied.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

Set in every shell before a task:
```bash
SRC=$HOME/Desktop/old_remote; DST=$HOME/Desktop/coding-agent; cd "$DST"
```

---

### Task 1: Repo hygiene and test tooling

**Files:**
- Create: `.githooks/pre-commit`, `.gitleaks.toml`, `.shellcheckrc`, `eslint.config.js`, `package.json`, `package-lock.json`, `.gitignore`

**Interfaces:**
- Produces: `npm ci` installs eslint + js-tiktoken (Task 2's `openwolf-cron-gate` needs js-tiktoken); `core.hooksPath=.githooks` makes every later commit run shellcheck, eslint and gitleaks.

- [ ] **Step 1: Check it fails first**

```bash
test -x .githooks/pre-commit && echo PRESENT || echo MISSING
```
Expected: `MISSING`

- [ ] **Step 2: Pre-flight and copy**

```bash
test "$(git -C "$SRC" rev-parse --short HEAD)" = 08ca385 && test -z "$(git -C "$SRC" status --porcelain)" || { echo "SOURCE NOT AT 08ca385 OR DIRTY"; exit 1; }
mkdir -p .githooks
cp "$SRC/.githooks/pre-commit" .githooks/pre-commit
cp "$SRC"/{.gitleaks.toml,.shellcheckrc,eslint.config.js,package.json,package-lock.json} .
```

- [ ] **Step 3: Write `.gitignore`** (runtime, lint, OpenWolf and hook-state entries; `plans/` anchored so `docs/plans/` stays tracked)

```bash
cat > .gitignore <<'EOF'
# Runtime / ephemeral Claude Code data (when installed as ~/.claude)
/plugins/
/cache/
/sessions/
/state/
/projects/
/debug/
/shell-snapshots/
/file-history/
/backups/
/downloads/
/statsig/
/ide/
/plans/
/security/
/worktrees/
/telemetry/
/hook-state/
.last-cleanup
.last-update-result.json
mcp-needs-auth-cache.json
history.jsonl
settings.local.json

# JS lint tooling
node_modules/

# macOS / editor noise
.DS_Store
*.log

# OpenWolf runtime state (keep knowledge files, exclude metrics/state)
.wolf/token-ledger.json
.wolf/cron-state.json
.wolf/daemon.log
.wolf/hooks/_session.json
.wolf/hooks/_session-*.json
.wolf/_cerebrum-guard-*.json
**/.wolf/claude-model-usage.jsonl
.wolf/designqc-report.json
.wolf/suggestions.json
.wolf/_skill-gate-*.json
.wolf/_gate-*.json
.wolf/_cron-gate.lock
.wolf/_last-seen-head
.wolf/_writecount-*.json
.wolf/*.md.bak

# context-mode runtime state
context-mode/*.log
context-mode/content/
EOF
```

- [ ] **Step 4: Install and enable**

```bash
npm ci --silent && git config core.hooksPath .githooks
npx eslint --version && git check-ignore -q docs/plans/x.md && echo "PLANS IGNORED (bad)" || echo "plans tracked (ok)"
```
Expected: an eslint version line, then `plans tracked (ok)`.

- [ ] **Step 5: Commit** (this commit runs the copied pre-commit; it must pass)

```bash
git add .githooks .gitleaks.toml .shellcheckrc eslint.config.js package.json package-lock.json .gitignore
git commit -m "chore: repo hygiene and lint tooling from agent-os-ultra

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Hooks, hook library, scripts, config and their tests

**Files:**
- Create under `hooks/`: `block-dangerous-git.sh`, `pre-skill-gate.js`, `post-skill-record.js`, `pre-read-check.js`, `session-start-reset-read-state.js`, `post-read-failure-rescue.js`, `pre-agent-tier-gate.js`, `worktree-path-guard.js`, `cerebrum-write-guard.js`, `cerebrum-write-guard-post.js`, `post-bash-truncate.js`, `subagent-thin-harness.js`, `subagent-thin-harness.md`, `pre-principles-injection.js`, `adhd-caveman.js`, `caveman-lexicon.md`, `context-mode-cache-heal.mjs`, `openwolf-cron-gate.js`, `pre-compact-snapshot.sh`, `post-compact-anatomy.sh`, `post-compact-observation.js`, `post-write-batch-nudge.js`, every matching `*.test.js`, and `hooks/lib/` (all files)
- Create under `scripts/`: `hook-input.js`, `wolf-observation-log.js`, `wolf-debt-scan.js`, `submodule-transfer.sh`, `setup-branch-protection.sh`, and their `*.test.js`
- Create: `config/claude-tier-limits.json`

**Interfaces:**
- Consumes: `node_modules/js-tiktoken` from Task 1.
- Produces: hook files at `hooks/<name>` that Task 5's `settings.json` registers by these exact names.

- [ ] **Step 1: Check it fails first**

```bash
node --test hooks/*.test.js 2>&1 | tail -1
```
Expected: an error that no test files match.

- [ ] **Step 2: Copy**

```bash
mkdir -p hooks/lib scripts config
for h in block-dangerous-git.sh pre-skill-gate.js post-skill-record.js pre-read-check.js session-start-reset-read-state.js post-read-failure-rescue.js pre-agent-tier-gate.js worktree-path-guard.js cerebrum-write-guard.js cerebrum-write-guard-post.js post-bash-truncate.js subagent-thin-harness.js subagent-thin-harness.md pre-principles-injection.js adhd-caveman.js caveman-lexicon.md context-mode-cache-heal.mjs openwolf-cron-gate.js pre-compact-snapshot.sh post-compact-anatomy.sh post-compact-observation.js post-write-batch-nudge.js; do
  cp -p "$SRC/hooks/$h" hooks/
  t="$SRC/hooks/${h%.*}.test.js"; [ -f "$t" ] && cp -p "$t" hooks/
done
cp -p "$SRC"/hooks/lib/* hooks/lib/
for s in hook-input.js wolf-observation-log.js wolf-debt-scan.js submodule-transfer.sh setup-branch-protection.sh; do
  cp -p "$SRC/scripts/$s" scripts/
  t="$SRC/scripts/${s%.*}.test.js"; [ -f "$t" ] && cp -p "$t" scripts/
done
cp "$SRC/config/claude-tier-limits.json" config/
```

- [ ] **Step 3: Run the tests here and in the source, and compare**

```bash
node --test hooks/*.test.js hooks/lib/*.test.js scripts/*.test.js 2>&1 | grep -E "^ℹ (tests|pass|fail)"
node --test hooks/*.test.js hooks/lib/*.test.js scripts/*.test.js 2>&1 | grep -E "^✖ " | sort -u > "$TMPDIR/dst-fail.txt"
(cd "$SRC" && node --test $(cd "$DST" && ls hooks/*.test.js hooks/lib/*.test.js scripts/*.test.js) 2>&1 | grep -E "^✖ " | sort -u) > "$TMPDIR/src-fail.txt"
diff "$TMPDIR/src-fail.txt" "$TMPDIR/dst-fail.txt" && echo "SAME FAILURES AS SOURCE"
```
Expected: `SAME FAILURES AS SOURCE`. The only failures are the 11 `openwolf-cron-gate` tests that already fail at `08ca385`. Any other failure means a missing dependency: find it with `grep -n "from '\.\./\|from '\./" <failing hook>`, copy it from `$SRC`, add it to this task's Files list, and re-run.

- [ ] **Step 4: Commit**

```bash
git add hooks scripts config
git commit -m "feat: copy CLAUDE.md hooks, scripts and tier config from agent-os-ultra

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Skills

**Files:**
- Create: `skills/<name>/` for the 28 skills below, `skills/shared-references/anti-slop-tells.md`, `brand/brand-guide.md`
- Modify: `skills/process-routing/SKILL.md` (replace whole file)

**Interfaces:**
- Produces: skill directories whose names match every skill named in `CLAUDE.md` §2 and `process-routing` (checked in Task 4).

- [ ] **Step 1: Check it fails first**

```bash
test -f skills/writing-plans/SKILL.md && echo PRESENT || echo MISSING
```
Expected: `MISSING`

- [ ] **Step 2: Copy (dereferencing superpowers symlinks)**

```bash
mkdir -p skills/shared-references brand
for s in brainstorming grilling writing-plans github-issue-first issue-backlog-cycle test-driven-development using-git-worktrees systematic-debugging verification-before-completion requesting-code-review receiving-code-review subagent-driven-development executing-plans finishing-a-development-branch grill-me context-tools session-reflect worktree-playbook debt-ledger wolf-init brand anti-slop-prose process-routing senior-engineering-partner codebase-design domain-modeling postgres handoff; do
  cp -RL "$SRC/skills/$s" skills/
done
cp "$SRC/skills/shared-references/anti-slop-tells.md" skills/shared-references/
cp "$SRC/brand/brand-guide.md" brand/
```

- [ ] **Step 3: Replace `skills/process-routing/SKILL.md` with the coding rows only**

```bash
cat > skills/process-routing/SKILL.md <<'EOF'
---
name: process-routing
description: "Use when deciding which specialist skill owns work outside the core lifecycle in CLAUDE.md §2: security audits, threat modeling or compliance, grilling a plan that did not come from brainstorming, module interface design, domain terms or ADRs, Postgres work, or a mid-task handoff."
---

# Process Routing

CLAUDE.md §2 holds the core lifecycle. This table holds the specialist routes. Each row names the trigger, the owner, and the caveats that keep it from colliding with a neighbour.

| When | Invoke | Caveats |
|------|--------|---------|
| Security posture, threat modeling, compliance | `senior-engineering-partner` with `AUDIT:` | Wins over any `security-auditor` route. Refs: `threat-modeling-and-api-design.md`, `secrets-and-key-rotation.md`, `frontend-web-security.md`. |
| A plan or design with soft spots that did not come through brainstorming | `grilling` (auto) or `/grill-me` | One question at a time, each with a recommended answer, never a bulk list. |
| Designing or evaluating a module's interface, seam, or "is this deep enough" | `codebase-design` | Vocabulary: interface, seam, adapter, deletion test. Use alongside `senior-engineering-partner` `REVIEW:`/`EXPLAIN:`. |
| Pinning down domain terms or recording a hard-to-reverse decision | `domain-modeling` | Writes `CONTEXT.md` and `docs/adr/`. |
| Postgres, TimescaleDB or PostGIS schema, indexing, search, migrations | `postgres` (external, `timescale/pg-aiguide`) | Leads on schema, indexing, types and migrations. `senior-engineering-partner` `AUDIT:` and the injection floor still apply on top. |
| Passing live task context to a fresh agent mid-task | `/handoff` | Writes to `.wolf/handoffs/`. Not `session-reflect`, which is a durable end-of-session cerebrum update, not a baton pass. |
EOF
```

- [ ] **Step 4: Verify**

```bash
test -z "$(find skills -type l)" && echo "no symlinks"
ls skills | grep -vc shared-references   # expect 28
for f in skills/*/SKILL.md; do python3 -c "import yaml,sys;d=yaml.safe_load(open(sys.argv[1]).read().split('---')[1]);assert d['name'] and d['description']" "$f" || echo "BAD $f"; done
grep -c "^| " skills/process-routing/SKILL.md   # expect 8 (header, divider, 6 rows)
```
Expected: `no symlinks`, `28`, no `BAD` lines, `8`.

- [ ] **Step 5: Commit**

```bash
git add skills brand
git commit -m "feat: copy CLAUDE.md skills; trim process-routing to coding routes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: CLAUDE.md

**Files:**
- Create: `CLAUDE.md` (from `$SRC/CLAUDE.md`, then edited)
- Create: `.claude/rules/portable-repo.md` (edited copy)

**Interfaces:**
- Consumes: paths from Tasks 2 and 3.
- Produces: `CLAUDE.md` whose referenced repo paths all resolve (checked in Task 7).

- [ ] **Step 1: Check it fails first**

```bash
test -f CLAUDE.md && echo PRESENT || echo MISSING
```
Expected: `MISSING`

- [ ] **Step 2: Copy and apply the spec's edits**

```bash
cp "$SRC/CLAUDE.md" CLAUDE.md
python3 - <<'PY'
p='CLAUDE.md'; s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1, a[:70]; s=s.replace(a,b)
def cut(start,end):
    global s
    i=s.index(start); j=s.index(end); s=s[:i]+s[j:]
rep("`brand` (HARD-GATE; `teach` lesson HTML is exempt) |", "`brand` (HARD-GATE) |")
rep("**Specialist routing** (genre stylebooks, frontend design and UI polish, security audits, plans handed over outside brainstorming, module design, domain modeling, Postgres, handoff, teaching, agent teams): see the `process-routing` skill.",
    "**Specialist routing** (security audits, plans handed over outside brainstorming, module design, domain modeling, Postgres, handoff): see the `process-routing` skill.")
rep("History and incident detail live in `docs/claude-md-archive.md` (not loaded).\n\n", "")
rep("- **Worktree repo guard:** `EnterWorktree` is blocked unless the session's working directory is this repo's main checkout.\n", "")
i=s.index("- **The openwolf daemon is not running**"); j=s.index("\n",i)
s=s[:i]+"- **The OpenWolf daemon is off** until this repo is installed (`wolf-init` starts it). Do not trust `.wolf/memory.md` recency; check `git log` / `gh pr list` directly."+s[j:]
rep("- Docs site: a `skills/**`-only edit does not redeploy `docs-site`. Touch a `docs-site/` file if the published page must update.\n", "")
rep("- New skills (need a symlink in `skills/`) and MCP servers load at session start.", "- New skills and MCP servers load at session start.")
i=s.index("### 3e. Model routing\n"); j=s.index("## 4. New Project Bootstrap")
s=s[:i]+"### 3e. Model routing\n- Haiku for mechanical work, Sonnet by default, Opus for complex multi-file reasoning, Fable only when Opus at high effort falls short.\n\n"+s[j:]
cut("## 5. Personal Knowledge Layer", "## 7. Reference Pointers")
rep("## 7. Reference Pointers", "## 5. Reference Pointers")
open(p,'w').write(s)
PY
```

- [ ] **Step 3: Copy the portable-repo rule without the agent-os-ultra `/teach` pointer**

```bash
mkdir -p .claude/rules
python3 - "$SRC/.claude/rules/portable-repo.md" <<'PY'
import sys
s=open(sys.argv[1]).read()
i=s.index("- Worked example and rationale:")
open('.claude/rules/portable-repo.md','w').write(s[:i].rstrip()+"\n")
PY
```

- [ ] **Step 4: Verify**

```bash
grep -nE "teach|docs-site|claude-md-archive|gbrain|understand-anything|local-model|Worktree repo guard|openwolf-mcp-api|symlink in" CLAUDE.md || echo "clean"
grep -n "^## \|^### " CLAUDE.md
grep -c "/Users/" CLAUDE.md .claude/rules/portable-repo.md
```
Expected: `clean`; headings `1`, `1a`, `2` (with Project Tier and gates), `3`, `3a`–`3e`, `4`, `5`; the `/Users/` count is `0` for `CLAUDE.md`. `portable-repo.md` quotes `/Users/paulmckay/...` as its example of what not to commit; replace each occurrence with `/Users/<you>/...` and re-run until both counts are `0`.

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md .claude/rules/portable-repo.md
git commit -m "feat: add CLAUDE.md trimmed for coding-agent

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: settings.json

**Files:**
- Create: `settings.json` (built from `$SRC/settings.json`)

**Interfaces:**
- Consumes: hook names from Task 2.
- Produces: one registration per copied hook (except the two `.md` data files), all loading from `"$HOME/.claude/hooks/<name>"`.

- [ ] **Step 1: Check it fails first**

```bash
test -f settings.json && echo PRESENT || echo MISSING
```
Expected: `MISSING`

- [ ] **Step 2: Build it**

```bash
python3 - "$SRC/settings.json" <<'PY'
import json, re, sys
src = json.load(open(sys.argv[1]))
KEEP = {"block-dangerous-git","pre-skill-gate","post-skill-record","pre-read-check","session-start-reset-read-state","post-read-failure-rescue","pre-agent-tier-gate","worktree-path-guard","cerebrum-write-guard","cerebrum-write-guard-post","post-bash-truncate","subagent-thin-harness","pre-principles-injection","adhd-caveman","context-mode-cache-heal","openwolf-cron-gate","pre-compact-snapshot","post-compact-anatomy","post-compact-observation","post-write-batch-nudge"}
NAME = re.compile(r'hooks/([A-Za-z0-9_-]+)\.(?:js|mjs|sh)')
def fix(cmd):
    cmd = re.sub(r'"?(?:\$CLAUDE_PROJECT_DIR|\$HOME/\.claude|~/\.claude)/hooks/([A-Za-z0-9_.-]+)"?', r'"$HOME/.claude/hooks/\1"', cmd)
    if cmd.startswith('"$HOME/.claude/hooks/block-dangerous-git.sh"'):
        cmd = "bash " + cmd
    return cmd
hooks = {}
for ev, groups in src["hooks"].items():
    out = []
    for g in groups:
        hs = []
        for h in g["hooks"]:
            m = NAME.search(h.get("command", ""))
            if m and m.group(1) in KEEP:
                hs.append({**h, "command": fix(h["command"])})
        if hs:
            out.append({**g, "hooks": hs})
    if out:
        hooks[ev] = out
allow = [a for a in src["permissions"]["allow"] if "understand-anything" not in a]
out = {
    "permissions": {
        "allow": allow,
        "deny": ["Read(**/.env)", "Read(**/.env.local)", "Read(**/*.pem)", "Read(**/*credentials*)"],
        "ask": ["Bash(git push:*)", "Bash(gh pr merge:*)"],
    },
    "model": src["model"],
    "hooks": hooks,
    "enabledPlugins": {"iso-24495-plain-language@iso-24495": True, "context-mode@context-mode": True},
    "extraKnownMarketplaces": {"iso-24495": src["extraKnownMarketplaces"]["iso-24495"]},
}
for k in ("askUserQuestionTimeout", "autoUpdatesChannel", "theme", "verbose"):
    out[k] = src[k]
json.dump(out, open("settings.json", "w"), indent=2)
open("settings.json", "a").write("\n")
PY
```

- [ ] **Step 3: Verify every registered script exists, no stray paths, nothing missing**

```bash
python3 - <<'PY'
import json, re, os
s = json.load(open("settings.json"))
cmds = [h["command"] for g in sum(s["hooks"].values(), []) for h in g["hooks"]]
names = set()
for c in cmds:
    assert "$CLAUDE_PROJECT_DIR/hooks" not in c and "/Users/" not in c and "~/.claude" not in c, c
    for f in re.findall(r'\$HOME/\.claude/hooks/([A-Za-z0-9_.-]+)', c):
        assert os.path.exists("hooks/" + f), f
        names.add(f)
print(len(cmds), "commands;", len(names), "distinct scripts")
assert "worktree-repo-guard.js" not in names
assert len(allow := s["permissions"]["allow"]) == 25, len(allow)
print("OK")
PY
```
Expected: `20 distinct scripts` (the 22 hook files minus the two `.md` data files), then `OK`. If a script is missing from the registrations, the source never registered it: report it rather than inventing a registration.

- [ ] **Step 4: Commit**

```bash
git add settings.json
git commit -m "feat: settings.json with ported hooks, plugins and permissions

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: OpenWolf

**Files:**
- Create (by `openwolf init`): `.wolf/*`, `.wolf/hooks/*`, `.claude/settings.json`
- Create: `.wolf/cross-cutting-principles.md` (copied)
- Modify: `CLAUDE.md` (remove the prepended block), `.claude/rules/openwolf.md` (replace with the source copy)

**Interfaces:**
- Produces: `.wolf/anatomy.md`, `.wolf/cerebrum.md`, `.wolf/memory.md`, `.wolf/buglog.json` that the Task 2 hooks read.

- [ ] **Step 1: Check it fails first**

```bash
test -f .wolf/anatomy.md && echo PRESENT || echo MISSING
```
Expected: `MISSING`

- [ ] **Step 2: Initialise, then clean up (grilling Q1)**

```bash
cp CLAUDE.md "$TMPDIR/CLAUDE.before-openwolf.md"
openwolf init
cp "$TMPDIR/CLAUDE.before-openwolf.md" CLAUDE.md
cp "$SRC/.claude/rules/openwolf.md" .claude/rules/openwolf.md
cp "$SRC/.wolf/cross-cutting-principles.md" .wolf/cross-cutting-principles.md
pm2 delete "openwolf-$(basename "$DST")" || true
```

- [ ] **Step 3: Verify**

```bash
ls .wolf/anatomy.md .wolf/cerebrum.md .wolf/memory.md .wolf/buglog.json .wolf/cross-cutting-principles.md .claude/settings.json
grep -c "OPENWOLF.md" CLAUDE.md                      # expect 0
diff -q "$SRC/.claude/rules/openwolf.md" .claude/rules/openwolf.md && echo "rules match source"
pm2 jlist | python3 -c "import json,sys;print([p['name'] for p in json.load(sys.stdin)])"   # must not list openwolf-coding-agent
grep -rl "/Users/" .wolf .claude || echo "no /Users/ paths"
```
Expected: all five files listed, `0`, `rules match source`, no `openwolf-coding-agent`, `no /Users/ paths`. If `.wolf/` files contain `/Users/`, they are runtime state: add each to `.gitignore` instead of committing it.

- [ ] **Step 4: Commit**

```bash
git add .wolf .claude CLAUDE.md .gitignore
git commit -m "feat: fresh OpenWolf state; source rules and cross-cutting principles

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: README and whole-repo verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Write README.md**

~~~bash
cat > README.md <<'EOF'
# coding-agent

A streamlined coding-agent setup for Claude Code, ported from `agent-os-ultra`: the `CLAUDE.md` process layer plus the skills and hooks it depends on. See `docs/specs/2026-12-03-port-claude-md-design.md` for what was kept and why.

## Layout
The repo root is laid out as `~/.claude`: `CLAUDE.md`, `settings.json`, `hooks/`, `skills/`, `config/`, `scripts/`. Hooks load from `$HOME/.claude/hooks/`, so they only run once the repo is installed there. **Installation is not decided yet.**

## Requirements
Node 24+, npm, `jq`, `gitleaks`, `shellcheck`, `openwolf`, `pm2`. Plugins: `iso-24495` (marketplace declared in `settings.json`) and `context-mode` (add its marketplace with `claude plugin marketplace add` before enabling).

## Develop
```bash
npm ci
git config core.hooksPath .githooks   # shellcheck, eslint, gitleaks on staged files
node --test hooks/*.test.js hooks/lib/*.test.js scripts/*.test.js
```
11 `openwolf-cron-gate` tests fail, as they do in `agent-os-ultra`.

## Known gaps
- Third-party skills (`obra/superpowers` MIT, `mattpocock/skills` MIT, `timescale/pg-aiguide` Apache-2.0) are copied without their licence text.
EOF
~~~

- [ ] **Step 2: Every path CLAUDE.md, process-routing and settings.json name resolves**

```bash
python3 - <<'PY'
import re, os
EXTERNAL = ("~", "$HOME", "http", "/")          # home paths, URLs, slash commands
NOT_PATHS = {"timescale/pg-aiguide", "agents/example.md"}   # a repo name; a stub file CLAUDE.md says to delete
CREATED_ON_USE = {".wolf/observations.md", ".wolf/handoffs/", "docs/adr/"}
import glob
bad = []
for f in ("CLAUDE.md", "skills/process-routing/SKILL.md"):
    for tok in re.findall(r'`([^`\s]+)`', open(f).read()):
        if "/" not in tok or tok.startswith(EXTERNAL) or "*" in tok or "<" in tok: continue
        if tok in NOT_PATHS or tok in CREATED_ON_USE: continue
        if os.path.exists(tok) or glob.glob("skills/*/" + tok): continue   # repo path, or skill-relative (e.g. scripts/gate.py)
        bad.append((f, tok))
print(bad or "ALL PATHS RESOLVE")
PY
```
Expected: `ALL PATHS RESOLVE`. For each item listed, copy the file from `$SRC` if the spec's manifest covers it; otherwise remove the reference from `CLAUDE.md` and note it in the PR body.

- [ ] **Step 3: Full checks**

```bash
node --test hooks/*.test.js hooks/lib/*.test.js scripts/*.test.js 2>&1 | grep -E "^ℹ (tests|pass|fail)"
git ls-files | xargs grep -l "/Users/" 2>/dev/null || echo "no /Users/ in tracked files"
gitleaks git --log-opts="origin/main..HEAD" --no-banner 2>&1 | tail -1
test -z "$(find . -path ./node_modules -prune -o -type l -print)" && echo "no symlinks"
```
Expected: fail count `11` (all `openwolf-cron-gate`), `no /Users/ in tracked files`, `no leaks found`, `no symlinks`.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: README for coding-agent

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### After merge (orchestrator, needs the user's yes): branch protection (grilling Q7)

Not part of the PR. Once the PR is merged and the user says yes:
```bash
bash scripts/setup-branch-protection.sh --help   # read its usage first
```
Apply the same settings as agent-os-ultra `main`: PR required, 0 approving reviews, no force pushes, admins enforced. Confirm with `gh api repos/paulchangmckay/coding-agent/branches/main/protection`.
