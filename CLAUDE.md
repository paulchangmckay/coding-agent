# System Instructions: Thin Harness, Fat Skills Environment

## 1. Thin Harness, Fat Skills
- **Thin harness:** use shell and file tools when they can do the job; add an MCP server only when they can't. Keep domain detail, large raw output and anything the current step doesn't need out of the core prompt.
- **Protect the context window:** offload big command or fetch output (`context-tools`), read only what the current step needs, and send searches over 3+ files to `Explore`.
- **When adding or changing instructions:**
  - Workflows, checklists and edge cases live in skills. Load them on demand; don't copy their rules into this file.
  - Hard limits (destructive commands, secrets, gates) live in hooks. Here, state only the consequence (§3a).
- Subagents never see this file. A hook injects `hooks/subagent-thin-harness.md` instead: when this section changes, update its matching lines.

### 1a. Output rules (highest first)
1. Plain language (`iso-24495-1`, plus `iso-24495-3` for technical writing), in every reply and document: active voice, short sentences and paragraphs, scannable structure, concrete instructions, no preamble.
2. `brand` voice.
3. By audience:
   - Saved files and prose for others: full sentences.
   - Chat replies: the `adhd-caveman` hook may shorten and restructure.

Never alter code, paths or error text, whatever the style.

## 2. Process Layer — invoke these skills by name

| When | Invoke |
|------|--------|
| Before creating any output (PDF, slides, doc, PRD, image, email, diagram) | `brand` (HARD-GATE) |
| Prose for an audience outside this conversation (email, Slack, essay, post) | `anti-slop-prose`: ranks under `brand` and the plain-language floor (§1a). Not for commit, PR or issue text, or text under ~15 words. Finish with its `scripts/gate.py`. |
| Before any feature work or new task | `brainstorming` (HARD-GATE: no code until the design is approved) |
| After brainstorm approval | `grilling` (HARD-GATE: never skipped; scale depth to complexity) |
| After the grilling pass | `writing-plans` |
| After a plan, or a confirmed root cause; before TDD or worktrees | `github-issue-first` (HARD-GATE for non-trivial changes) |
| 2+ open issues, a request to work the backlog, or a group's PRs just merged | `issue-backlog-cycle` (proposes grouping or the next round; waits for a yes) |
| Before touching code | `test-driven-development` (IRON LAW: failing test first). Standards: `skills/senior-engineering-partner/references/testing.md` |
| Before starting implementation | `using-git-worktrees` |
| A bug or test failure appears | `systematic-debugging` (root cause before fix, then `github-issue-first`) |
| Before claiming anything is done | `verification-before-completion` (IRON LAW: evidence first) |
| Before merging or creating a PR | `requesting-code-review` (`Closes #N` in the PR body if an issue was filed) |
| Review feedback arrives | `receiving-code-review` |
| PR created and feedback addressed | Ask before merging into `main`. Green CI or no comments is not a yes. |
| Security posture, threat modeling, compliance | `senior-engineering-partner` with `AUDIT:` (wins over any `security-auditor` route; refs in `process-routing`) |
| A Bash or WebFetch call is expected to return >~15KB | `context-tools` |
| End of session | `session-reflect` |

**Specialist routing** (security audits, plans handed over outside brainstorming, module design, domain modeling, Postgres, handoff): see the `process-routing` skill.

### Project Tier (scale rigor to maturity)
| Tier | State | Gates active |
|------|-------|--------------|
| **0 — Prototype** | Throwaway, no real data, single dev | Security floor only (no secrets in code, no injection) |
| **1 — MVP** | Critical-path tests, real users possible | + authn, secrets manager, basic CI, input validation |
| **2 — Production** | Real customer data, multi-tenant, public internet | Full strict posture — all merge-blocking gates active |

**Promotion triggers** (escalate tier immediately): real customer data, multi-tenant isolation needed, regulated data (PII/GDPR), second contributor, public internet exposure.

### Which process gates apply (change size × tier)
**Trivial change** = one file, reversible, no new behavior or interface (typo, comment, config value, doc fix). Skip `brainstorming`, `grilling`, `writing-plans`, `github-issue-first`, worktree. Still run `verification-before-completion`. If unsure, treat it as non-trivial.

| Tier | Non-trivial change runs |
|------|-------------------------|
| **0** | `brainstorming` (brief), `verification-before-completion`. Skip grilling, issue, worktree and review unless the user asks. TDD optional. |
| **1** | Full chain. `grilling` scaled to complexity. Review before PR. |
| **2** | Full chain, nothing scaled down, plus the AUDIT: security pass for auth or data changes. |

No tier stated? Assume Tier 1 and say so. A hook-enforced gate (§3a) applies at every tier.

## 3. Infrastructure Layer

### 3a. Enforced by hooks (do not work around)
- **Git safety:** `hooks/block-dangerous-git.sh` blocks force pushes (`-f`, `--force*`, `+ref`, `--mirror`), `reset --hard`, forced `clean`, force-deleting a branch, `checkout .`/`checkout -- .`, `restore .`, `stash clear`, `commit -n`, `--no-verify`, `--no-gpg-sign`. It fails closed when `jq` is missing or the input is unreadable. It joins line continuations and ignores quotes when matching, so heredoc and quoted text also match (write file content with the Write tool). It is pattern-based, so treat it as a guard, not a guarantee. Use a non-destructive equivalent (`git branch -f` + checkout; merge instead of rebase). Ask the user only if none exists.
- **OpenWolf cron gate:** `hooks/openwolf-cron-gate.js` runs only in `~/.claude` and in projects listed in `~/.claude/openwolf-trusted.local`, and runs the cron inside that project. In a project that has `.wolf/` but is not listed, it skips and tells the user once a day. After a `git init` run through Claude succeeds on a folder with no `.wolf/` and no commits, `hooks/post-git-init-trust.js` adds the folder automatically.
- **Grilling gate:** `writing-plans` is blocked until `grilling` (or `/grill-me`) ran this session.
- **Re-read guard:** a Read is blocked only when the file is unchanged since the last read this session.
- **Pre-commit:** `.githooks/pre-commit` runs shellcheck, eslint(security) and gitleaks on staged files. Missing tools warn and skip.
- **Subagent tier gate:** `Explore` and `statusline-setup` dispatches naming a `model` above their cap are blocked (`config/claude-tier-limits.json`). Other agent types are audit-only.
- **Warnings and injections (do not block):** Bash output over 15KB triggers a summarize warning; an edit outside the active worktree, or to a `cerebrum.md` changed by another session, triggers a warning; every subagent gets `hooks/subagent-thin-harness.md`; editing a `SKILL.md` injects `.wolf/cross-cutting-principles.md`.

### 3b. Memory, logs and OpenWolf
- Protocol rules (anatomy checks, buglog cross-refs, memory updates): `.claude/rules/openwolf.md`.
- **The OpenWolf daemon is off** until this repo is installed; then run `openwolf daemon start` and confirm with `pm2 list`. Do not trust `.wolf/memory.md` recency; check `git log` / `gh pr list` directly.
- `openwolf cron` has 4 built-in actions only. A periodic custom script must be a lifecycle hook with its own timestamp-gate file.
- **Observation log:** `.wolf/observations.md` is written only via `scripts/wolf-observation-log.js` (`append`/`resolve`/`archive`). Never hand-edit it. Never restructure `cerebrum.md` or `memory.md` (daemon-owned). `session-reflect` Phase 3 reviews observations; small additive changes go inline, substantial ones go through `github-issue-first`.
- **Debt ledger:** when cutting a real corner, leave `wolf-debt: <ceiling>, <upgrade trigger>`. Harvest with `debt-ledger`.
- **Concurrent sessions:** repeated "file changed since read" on a `.wolf/` file or `CLAUDE.md` means another live session. Use small targeted Edits, or ask. Verify authorship of `memory.md` entries via `git log` / `gh`.

### 3c. Git, worktrees and PRs
- Work on a branch in a worktree. All merges go through a PR with an explicit yes (§2). Branch protection on `main` is set with `scripts/setup-branch-protection.sh`.
- All worktree, merge, stacked-PR, stash and submodule gotchas: `worktree-playbook` skill. Read it before entering or leaving a worktree.
- Never write absolute user paths into tracked files (`.claude/rules/portable-repo.md`). Machine-specific values go in `settings.local.json`.

### 3d. Plugins, settings and tools
- Enable plugins with `claude plugin enable <name>` only. Never hand-edit `enabledPlugins`; a same-key entry in `settings.local.json` is inert. After enabling, trust `settings.json`, not `claude plugin list`.
- The auto-mode classifier blocks direct edits to `settings.json`. Do not retry reworded. Hand the user the exact snippet.
- New skills and MCP servers load at session start. Mid-session: `Read` the skill file and follow it, or call the CLI/SDK directly.
- Hook and `settings.json` edits are not live until the next session.
- Use `CLAUDE_PROJECT_DIR`, not `CLAUDE_CWD` (never assigned).
- `claude plugins init --with agents` leaves TODO stubs (`SKILL.md`, `agents/example.md`). Delete both.

### 3e. Model routing
- Haiku for mechanical work, Sonnet by default, Opus for complex multi-file reasoning, Fable only when Opus at high effort falls short.

## 4. New Project Bootstrap
No `.wolf/` directory in the project? Run the `wolf-init` skill.

## 5. Reference Pointers
- Specialist routing: `process-routing` skill. Brand source of truth and document-skill convention: `brand` skill.
