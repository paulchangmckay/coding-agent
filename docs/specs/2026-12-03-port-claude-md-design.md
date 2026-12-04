# Port CLAUDE.md from agent-os-ultra: design

Status: design approved and grilled 2026-12-03. Source: `paulchangmckay/agent-os-ultra` at `main` plus branch `claude-md-drop-2a` (CLAUDE.md without §2a).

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
| `openwolf init` side effects (grilling Q1) | Run it, then remove the block it prepends to `CLAUDE.md`, overwrite its `.claude/rules/openwolf.md` with agent-os-ultra's edited copy, and `pm2 delete` the daemon it starts. |
| Permissions (Q2) | Drop the two `understand-anything` allows and `TRACE_TO_LANGSMITH`. Add `deny` for `Read(**/.env)`, `Read(**/.env.local)`, `Read(**/*.pem)`, `Read(**/*credentials*)`, and `ask` for `Bash(git push:*)`, `Bash(gh pr merge:*)`. Keep the other 25 allows and the personal settings. |
| Hook script paths (Q3) | Every hook command loads its script from `$HOME/.claude/hooks/...`. `$CLAUDE_PROJECT_DIR` stays only as data (arguments, project `.wolf/`). |
| `worktree-repo-guard` (Q4) | Not copied. It hardcodes `~/.claude` and would block `EnterWorktree` in every other project. Drop its §3a line. |
| Third-party licences (Q5) | Not handled now. Known gap (see Risks). |
| Plan execution chain (Q6) | Copy `subagent-driven-development`, `executing-plans`, `finishing-a-development-branch`: `writing-plans` requires them. |
| Branch protection (Q7) | Copy `scripts/setup-branch-protection.sh` (+ test). After this PR merges, and with the user's yes, apply agent-os-ultra's settings to `coding-agent` `main`. |

## Non-goals
- No change to agent-os-ultra or to the live `~/.claude`.
- No installation or sync into `~/.claude`.
- No hook rewrites: hooks stay Node, as in the source.
- No agent-os-ultra history (memory, cerebrum, buglog, observations).

## Manifest
Paths are relative to the agent-os-ultra root. Symlinks into `superpowers/` are copied as real directories.

### Skills (`skills/`)
- Lifecycle: `brainstorming`, `grilling`, `writing-plans`, `github-issue-first`, `issue-backlog-cycle`, `test-driven-development`, `using-git-worktrees`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`
- Plan execution: `subagent-driven-development`, `executing-plans`, `finishing-a-development-branch`
- Shared: `shared-references/anti-slop-tells.md` (linked from `anti-slop-prose`)
- Gates and session: `grill-me`, `context-tools`, `session-reflect`, `worktree-playbook`, `debt-ledger`, `wolf-init`
- Output: `brand`, `anti-slop-prose`
- Routing: `process-routing` (trimmed), `senior-engineering-partner`, `codebase-design`, `domain-modeling`, `postgres`, `handoff`

### Hooks (`hooks/`), each with its `*.test.js` where one exists
- §3a enforced: `block-dangerous-git.sh`, `pre-skill-gate.js`, `post-skill-record.js`, `pre-read-check.js`, `session-start-reset-read-state.js`, `post-read-failure-rescue.js`, `pre-agent-tier-gate.js`
- §3a warnings and injections: `worktree-path-guard.js`, `cerebrum-write-guard.js`, `cerebrum-write-guard-post.js`, `post-bash-truncate.js`, `subagent-thin-harness.js`, `subagent-thin-harness.md`, `pre-principles-injection.js`
- Output: `adhd-caveman.js`, `caveman-lexicon.md`
- `context-tools`: `context-mode-cache-heal.mjs`
- OpenWolf: `openwolf-cron-gate.js`, `pre-compact-snapshot.sh`, `post-compact-anatomy.sh`, `post-compact-observation.js`, `post-write-batch-nudge.js`
- Library: `hooks/lib/` (all files)

### Scripts and config
- `scripts/hook-input.js` (+ test), `scripts/wolf-observation-log.js` (+ test), `scripts/wolf-debt-scan.js` (+ test), `scripts/submodule-transfer.sh` (+ test), `scripts/setup-branch-protection.sh` (+ test)
- `config/claude-tier-limits.json`
- `brand/brand-guide.md`

### Repo hygiene
- `.githooks/pre-commit`, `.gitleaks.toml`, `.shellcheckrc`, `eslint.config.js`, `package.json`, `package-lock.json`
- `.gitignore`: the OpenWolf and hook-state entries only
- `.claude/rules/openwolf.md`, `.claude/rules/portable-repo.md`

### OpenWolf
- Run `openwolf init` in `coding-agent` for a fresh `.wolf/` and its project hooks (`.claude/settings.json`, 6 hooks under `.wolf/hooks/`; verified in a scratch repo, no overlap with root `settings.json`). Then apply the Q1 clean-up.
- Copy `.wolf/cross-cutting-principles.md`.

## Edits after copying
- **`CLAUDE.md`:** delete §5 and §6. §3e keeps only the Claude tier line. The specialist pointer lists only the coding routes. The `brand` row drops the `teach` exemption. §3c drops the docs-site line. §3d drops "need a symlink in `skills/`". §3a drops the worktree repo guard line. §3b drops the agent-os-ultra-specific daemon note (`openwolf-mcp-api`).
- **`process-routing`:** keep only the six coding rows.
- **`settings.json`:** keep only hook entries for the manifest hooks, with script paths per Q3; the `iso-24495` and `context-mode` plugins and their marketplaces; permissions and settings per Q2. No absolute user paths.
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
- **Third-party licences not carried (Q5).** 14 skills come from MIT (`obra/superpowers`, `mattpocock/skills`) or Apache-2.0 (`timescale/pg-aiguide`) repos and are copied into a public repo without their licence text. `senior-engineering-partner` and `anti-slop-prose` keep their own files.
- **OpenWolf daemon is off by design (Q1).** `wolf-init` restarts it once the install target is decided.

## Review fixes (2026-12-03)
1. `CLAUDE.md` output rules: dropped the `agent-stylebooks` pointer (not ported).
2. `adhd-caveman` dependencies: copied `.i-have-adhd-always`, added the `i-have-adhd` marketplace and a disabled plugin entry to `settings.json`, noted both in the README.
3. `.gitignore`: added more runtime directories, credential files, `.env*` (keeping `.env.example`) and Python caches.
4. `settings.json`: added 11 more `deny` rules for credential paths and keys (not `.env.*`, so `.env.example` stays readable).
5. `.gitleaks.toml`: removed the `superpowers/` allowlist and narrowed the `senior-engineering-partner` allowlist to `evals/scenarios/`.
6. `CLAUDE.md`: corrected the daemon restart line and the branch protection claim.
7. `hooks/pre-compact-snapshot.sh`: collapsed the double blank line before `exit 0`.

Deferred to issues before install: permission allow-list and git-hook hardening; OpenWolf cron gate scope; CI, licences and other follow-ups.
