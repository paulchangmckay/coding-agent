# Install hardening (#2, #3): design

Status: design approved and grilled 2026-12-04. Issues: #2 (permissions and git-safety hook), #3 (OpenWolf cron gate scope). Tier 2: security change, full chain. One PR on `feature/2-3-install-hardening`, `Closes #2, Closes #3`.

## Goal
Make `coding-agent` safe to install as `~/.claude`:
- Untrusted repo content must not run code without a prompt.
- It must not destroy git history.
- It must not make the OpenWolf cron hook read files or seed context.

## Decisions
| Question | Decision |
|---|---|
| Cron trust model (#3) | Allowlist. The gate runs only for `~/.claude` itself and for projects listed in `~/.claude/openwolf-trusted.local`. |
| How projects join the allowlist | Automatically on `git init` run through Claude's Bash tool. Only when the target has neither `.git` nor `.wolf/` beforehand. Otherwise by hand, one line in the file. |
| Allow list (#2) | Remove `Bash(node:*)`, `Bash(npm run:*)`, `Bash(pnpm:*)`, `Bash(cp:*)`, `Bash(mv:*)`. Add `Bash(node --test:*)`, `Bash(npm test)`, `Bash(npm run lint)`, `Bash(npm run lint:sh)`. Add `"test": "node --test"` to `package.json` (no test script exists today). No sandbox change. |
| Git-safety hook (#2) | Keep bash and whole-string regex matching. Add patterns for every listed bypass, fail closed, add tests. |
| Protect the trust file from Claude's own edits (grilling Q1) | No. No deny or ask rule on it. Accepted risk (see Risks). |
| Pattern scope (Q2) | Each pattern stops at shell separators (`;`, `&`, `|`): `git <subcommand>[^;&|]*<flag>`. Global options between `git` and the subcommand (`-C <dir>`, `-c <k=v>`) are allowed. |
| Notice on skip (Q3) | Yes, to the user only, at most once a day per project. |
| Helper for existing projects (Q4) | No script. README one-liners only. |

## Components

### 1. Permissions (`settings.json`)
- Apply the allow-list change from Decisions.
- Deny and ask rules are unchanged.

### 2. Git-safety hook (`hooks/block-dangerous-git.sh`)
- **Fail closed.** Exit 2 with a `BLOCKED:` message on stderr in three cases:
  - `jq` is not on the `PATH`;
  - stdin is not valid JSON;
  - `.tool_input.command` is missing.
- **Matching.** Matching stays on the whole command string, so `bash -c "…"`, heredocs and `$(…)` text are still caught. Each pattern runs from `git` (with optional global options such as `-C <dir>` and `-c <k=v>`) through `[^;&|]*` to the flag, so a flag that belongs to a later command in a chain does not count.
- **Patterns.** Every row below must block:

  | Bypass | Example |
  |---|---|
  | Short no-verify | `git commit -n -m x`, `git commit -nm x`, `git commit -am x -n` |
  | Long no-verify, no-gpg-sign, gpgsign override | `--no-verify`, `--no-gpg-sign`, `commit.gpgsign=false` (kept) |
  | Force-delete branch | `git branch -D x`, `git branch --delete --force x`, `git branch -d -f x` |
  | Forced clean (any short-flag cluster containing `f`) | `git clean -f`, `-fd`, `-df`, `-xdf`, `-fdx`, `--force` |
  | Discard working tree | `git checkout .`, `git checkout -- .`, `git restore .`, `git restore --staged --worktree .` |
  | Hard reset with any spacing | `git reset --hard`, `git reset  --hard HEAD~1` |
  | Force push | `push -f`, `push origin main -f`, `push --force`, `push --force-with-lease`, `push origin +main`, `push --mirror` |
  | Drop all stashes | `git stash clear` |
  | Global options before the subcommand | `git -C ../x push -f`, `git -c core.hooksPath=/dev/null commit -n -m x` |
- **Must still pass:**
  - `git push origin feature/x`
  - `git commit -m "fix -f flag handling"`
  - `git clean -n`
  - `git clean --dry-run`
  - `git branch -d merged`
  - `git checkout -b x`
  - `git checkout main`
  - `git restore file.txt`
  - `git stash list`
  - `grep -n foo file`
  - `ls -f`
  - `git push origin x && grep -f list.txt log`
  - `git status; rm -f tmp.txt`
- **Accepted false positive.** A forbidden string inside a quoted commit message still blocks. Example: `git commit -m "do not push --force"`. This is the existing documented behaviour ("matches inside heredocs").

### 3. Trusted projects (`hooks/lib/trusted-projects.js`, new)
- `trustFilePath()` returns `$HOME/.claude/openwolf-trusted.local`. Tests override `HOME`.
- `isTrusted(dir)` returns true when either:
  - `realpath(dir)` equals `realpath($HOME/.claude)`; or
  - it equals the realpath of a non-empty, non-`#` line in the trust file.
- **Error handling for `isTrusted`:**
  - A missing trust file means only `~/.claude` is trusted.
  - A line whose path no longer exists is ignored.
  - Any read error returns false (fail safe).
- `addTrusted(dir)` resolves the absolute path, then appends one line. It skips the write if the folder is already trusted, and creates the file if it is absent. The folder need not exist yet: the path is resolved with `path.resolve`, then realpath once the folder exists. Errors are swallowed and return false.
- `.gitignore` gains `/openwolf-trusted.local`.

### 4. Cron gate (`hooks/openwolf-cron-gate.js`)
- In `main()`, after the `.wolf/` existence check, when `!isTrusted(cwd)`: skip the cron run and exit 0.
- **Skip notice (Q3).** On a skip, print `{"systemMessage": "OpenWolf cron skipped: <dir> is not in ~/.claude/openwolf-trusted.local"}` on stdout, so Claude Code shows it to the user without adding it to Claude's context. Not on stderr: the user's `verbose` is `false`, so stderr on exit 0 is hidden. At most once a day per project: the marker is `~/.claude/hook-state/openwolf-untrusted-notice.json` (a map of realpath to last-notice time). Nothing is written inside the untrusted project. The builder confirms `systemMessage` behaviour for SessionStart and Stop in the current Claude Code hook docs before relying on it.
- No other change.

### 5. Auto-trust on `git init` (`hooks/pre-git-init-trust.js`, new; PreToolUse, matcher `Bash`)
- **Input.** It reads the hook JSON from `scripts/hook-input.js` (`tool_input.command`, `cwd`).
- **Recognised forms.** The whole command must be one of these. Leading `mkdir -p <dir> &&` segments are allowed.
  - `git init`, which targets `cwd`;
  - `git init <dir>`, which targets `<dir>` resolved against `cwd`;
  - `cd <dir> && git init`, which targets `<dir>` resolved against `cwd`.
- `<dir>` is a single token without shell metacharacters, optionally quoted, and may start with `~/`. `git init` flags other than `-q`/`--quiet` make the form unrecognised.
- **Eligibility.** The target must have neither `.git` nor `.wolf` at hook time. A missing target is eligible. If eligible, the hook calls `addTrusted(target)`.
- **Never blocks.** It always exits 0 with no stdout, and a crash is caught.
- **Registration.** `settings.json`, PreToolUse `Bash`:
  `node "$HOME/.claude/hooks/pre-git-init-trust.js"`
- **Known limits:**
  - `git init` run outside Claude is not seen.
  - A denied `git init` still adds its (fresh, empty) folder. This is harmless.

### 6. Docs
- **CLAUDE.md §3a:**
  - Replace the git-safety line's "No bypass" with an accurate summary.
  - Add one line: "**OpenWolf cron gate:** runs only in `~/.claude` and projects listed in `~/.claude/openwolf-trusted.local`; `git init` through Claude adds a fresh folder automatically."
- **README:** how to trust a project by hand:
  - from the project, `echo "$PWD" >> ~/.claude/openwolf-trusted.local`;
  - to list candidates, `find <dir> -maxdepth 3 -type d -name .wolf -prune`.

### 7. Upstream report
- Write a private draft in the gitignored `docs/security/private/`. It is never committed, because this repo is public and the bug is not yet reported upstream.
- Nothing is filed upstream without the user's yes. Prefer a private security advisory over a public issue.

## Testing
- `hooks/block-dangerous-git.test.js` (new, `node --test`):
  - spawns the script with JSON on stdin;
  - one case per row of the bypass table (exit 2);
  - one case per must-pass command (exit 0);
  - a no-`jq` case, with `PATH` limited to a temp folder holding only `bash`, which must exit 2;
  - a bad-JSON case (exit 2).
- `hooks/lib/trusted-projects.test.js` (new):
  - `~/.claude` is trusted;
  - a listed folder is trusted;
  - a symlink to a listed folder is trusted;
  - an unlisted folder is not trusted;
  - comment and blank lines are ignored;
  - a missing file trusts only `~/.claude`;
  - `addTrusted` deduplicates.
  - All cases use a temporary `HOME`.
- `hooks/openwolf-cron-gate.test.js`:
  - an untrusted project with `.wolf/` runs nothing (the `WOLF_CRON_CMD` stub is not called);
  - a trusted project behaves as before;
  - existing tests are updated to set up trust;
  - an untrusted skip prints the `systemMessage` JSON once, and not again within a day.
- `hooks/post-git-init-trust.test.js` (new; was `pre-` before the review fixes):
  - each recognised form adds the right path;
  - a target with `.git` or `.wolf/` is not added;
  - an unrecognised form (`git clone …`, `git init --bare x; rm -rf y`, `git init $(…)`) is not added;
  - it always exits 0.
- **Full suite:** `node --test` passes, `npm run lint` passes, and the pre-commit hook runs on every commit.

## Non-goals
- Claude Code Bash sandbox (consider later under #4).
- A Node rewrite or shell parser for the git hook.
- OpenWolf manifest pinning.
- Installing into `~/.claude`.
- Filing the upstream report without a yes.

## Risks
- **The regex hook stays best-effort.** Obfuscation it cannot see includes variables (`F=-f; git push $F`), aliases and `eval` of encoded strings. CLAUDE.md will say "blocks", not "no bypass". The deny and ask rules and the shorter allow list are the second layer.
- **The trust file is editable by Claude (Q1).** A prompt injection could ask Claude to append a hostile repo's path. Accepted: no deny rule, so you can still edit it through Claude. Watch for edits to it in tool calls.
- **A trusted project can change its own manifest.** A `git pull` that changes `.wolf/cron-manifest.json` in a trusted repo is trusted. Accepted: trust is per project, not per manifest.
- **More permission prompts** for `cp`, `mv`, ad-hoc `node` and `pnpm`. This is the intended trade.

## Review fixes (2026-12-04)
agent-reviewer and security-auditor reviewed the first build. These changes supersede the sections above where they differ.

| Finding | Change |
|---|---|
| Test and lint allow rules run repo-supplied code in every project (user decision) | `npm test`, `npm run lint`, `npm run lint:sh` and `node --test:*` moved to this repo's project-scope `.claude/settings.json`. The global `settings.json` has none of them. |
| `Bash(openwolf:*)` lets Claude run `openwolf cron run` in any repo (user decision) | Replaced with `Bash(openwolf status)`. |
| Cron gate checked one folder but ran OpenWolf in Claude's current folder | `spawnSync` now runs with `cwd` set to the trusted project folder. No folder-equality check, because worktree sessions legitimately differ. |
| Auto-trust ran before the permission prompt (user decision) | Now `hooks/post-git-init-trust.js` on PostToolUse. Adds the folder only if `.git` is a directory, there is no `.wolf`, and there are no commits; it fails safe on reftable repos, detached HEAD and `.git` files. |
| A newline in a quoted `git init` path injected any folder into the trust file | The parser rejects control characters, and `addTrusted` refuses paths with control characters. Each layer has its own test. |
| A quoted `~` was expanded | Only an unquoted `~` expands. |
| Relative trust-file lines resolved against the hook's folder | Lines that are not absolute are ignored. |
| Git hook gaps: `commit.gpgSign` in any case or false value, `core.hooksPath`, backslash continuations, quoted flags, abbreviated `--no-veri`/`--no-g` | All blocked. Each pattern also runs on a copy with quotes and backslashes removed. `core.hooksPath` is blocked everywhere, including `git config core.hooksPath .githooks`, which the user now runs. |
| Write-up of an unreported vulnerability in a public repo (user decision) | Moved to the gitignored `docs/security/private/`, and the branch history was rebuilt before the first push so no commit contains it. |

Deferred to issues: #7 (remaining git write paths), #8 (Bash reads outside the working folders), #9 (broad folders, symlinked trust paths, notice state).
