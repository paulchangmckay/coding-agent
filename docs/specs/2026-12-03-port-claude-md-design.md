# Port CLAUDE.md from agent-os-ultra: design

Status: design approved 2026-12-03. Source: `paulchangmckay/agent-os-ultra` at `main` plus branch `claude-md-drop-2a` (CLAUDE.md without §2a).

## Goal
Give `coding-agent` the agent-os-ultra `CLAUDE.md` and everything it needs to work: the skills it routes to, the hooks it says are enforced, and their scripts, config and tests. Leave out everything the file does not depend on.

## Decisions
| Question | Decision |
|---|---|
| Copy or move | Copy. agent-os-ultra is not changed. |
| OpenWolf | Bring it, with a fresh `.wolf/` from `openwolf init`. Only `cross-cutting-principles.md` is copied, because §3a names it. |
| §5 gbrain, §6 knowledge graph | Drop both. |
| Specialist routes | Coding rows only: security `AUDIT:`, `grilling`/`grill-me`, `codebase-design`, `domain-modeling`, `postgres`, `/handoff`. |
| Output layer | Keep `iso-24495` (plugin), `adhd-caveman` hook, `anti-slop-prose`, `brand`. |
| Model routing (§3e) | Keep the Claude tier guidance and the tier gate. Drop local-model routing. |
| Install target | Not decided. Use the agent-os-ultra layout (repo root = `~/.claude`) so it can be installed later unchanged. Nothing is installed by this work. |
| Approach | Copy and trim in one PR. No git history is carried over. |

## Non-goals
- No change to agent-os-ultra or to the live `~/.claude`.
- No installation or sync into `~/.claude`.
- No hook rewrites: hooks stay Node, as in the source.
- No agent-os-ultra history (memory, cerebrum, buglog, observations).

## Manifest
Paths are relative to the agent-os-ultra root. Symlinks into `superpowers/` are copied as real directories.

### Skills (`skills/`)
- Lifecycle: `brainstorming`, `grilling`, `writing-plans`, `github-issue-first`, `issue-backlog-cycle`, `test-driven-development`, `using-git-worktrees`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`
- Gates and session: `grill-me`, `context-tools`, `session-reflect`, `worktree-playbook`, `debt-ledger`, `wolf-init`
- Output: `brand`, `anti-slop-prose`
- Routing: `process-routing` (trimmed), `senior-engineering-partner`, `codebase-design`, `domain-modeling`, `postgres`, `handoff`

### Hooks (`hooks/`), each with its `*.test.js` where one exists
- §3a enforced: `block-dangerous-git.sh`, `pre-skill-gate.js`, `post-skill-record.js`, `pre-read-check.js`, `session-start-reset-read-state.js`, `post-read-failure-rescue.js`, `pre-agent-tier-gate.js`, `worktree-repo-guard.js`
- §3a warnings and injections: `worktree-path-guard.js`, `cerebrum-write-guard.js`, `cerebrum-write-guard-post.js`, `post-bash-truncate.js`, `subagent-thin-harness.js`, `subagent-thin-harness.md`, `pre-principles-injection.js`
- Output: `adhd-caveman.js`, `caveman-lexicon.md`
- `context-tools`: `context-mode-cache-heal.mjs`
- OpenWolf: `openwolf-cron-gate.js`, `pre-compact-snapshot.sh`, `post-compact-anatomy.sh`, `post-compact-observation.js`, `post-write-batch-nudge.js`
- Library: `hooks/lib/` (all files)

### Scripts and config
- `scripts/hook-input.js` (+ test), `scripts/wolf-observation-log.js` (+ test), `scripts/wolf-debt-scan.js` (+ test), `scripts/submodule-transfer.sh` (+ test)
- `config/claude-tier-limits.json`
- `brand/brand-guide.md`

### Repo hygiene
- `.githooks/pre-commit`, `.gitleaks.toml`, `.shellcheckrc`, `eslint.config.js`, `package.json`, `package-lock.json`
- `.gitignore`: the OpenWolf and hook-state entries only
- `.claude/rules/openwolf.md`, `.claude/rules/portable-repo.md`

### OpenWolf
- Run `openwolf init` in `coding-agent` for a fresh `.wolf/` and its project hooks.
- Copy `.wolf/cross-cutting-principles.md`.

## Edits after copying
- **`CLAUDE.md`:** delete §5 and §6. §3e keeps only the Claude tier line. The specialist pointer lists only the coding routes. The `brand` row drops the `teach` exemption. §3c drops the docs-site line. §3d drops "need a symlink in `skills/`".
- **`process-routing`:** keep only the six coding rows.
- **`settings.json`:** keep only hook entries for the manifest hooks, the `iso-24495` and `context-mode` plugins and their marketplaces, and the permissions. No absolute user paths.
- **`.claude/rules/portable-repo.md`:** drop the pointer to the agent-os-ultra `/teach` workspace.
- **`README.md`:** what this repo is, how to run the tests, and that installation is not decided yet.

## Verification
- Every copied `*.test.js` passes with `node --test` in `coding-agent` (pre-existing failures are compared against agent-os-ultra and reported, not hidden).
- Every path named in `CLAUDE.md`, `settings.json` and the copied skills resolves inside `coding-agent`, or is a documented external (`~/.claude.json`, plugins).
- `gitleaks` finds nothing; `grep -r /Users/` finds no tracked file.
- `.githooks/pre-commit` runs on the commit (`git config core.hooksPath .githooks`).

## Risks
- **`openwolf-cron-gate` tests fail in agent-os-ultra today (11 of 16).** They will likely fail here too. Report them; fixing them is separate work.
- **Hooks assume the repo is `~/.claude`** (`$HOME/.claude/hooks/...`). They will not fire from this clone until it is installed. Tests run them directly, so this does not block verification.
- **`openwolf init` writes `.claude/settings.json` hooks** that may overlap with root `settings.json`. Check after running it and keep one registration per hook.
