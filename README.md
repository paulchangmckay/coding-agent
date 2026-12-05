# coding-agent

A streamlined coding-agent setup for Claude Code, ported from `agent-os-ultra`: the `CLAUDE.md` process layer plus the skills and hooks it depends on. See `docs/specs/2026-12-03-port-claude-md-design.md` for what was kept and why.

## Layout
The repo root is laid out as `~/.claude`: `CLAUDE.md`, `settings.json`, `hooks/`, `skills/`, `config/`, `scripts/`. Hooks load from `$HOME/.claude/hooks/`, so they only run once the repo is installed there. **Installation is not decided yet.**

## Requirements
Node 24+, npm, `jq`, `gitleaks`, `shellcheck`, `openwolf`, `pm2`. The `adhd-caveman` hook needs the `i-have-adhd` marketplace added and the flag file `~/.claude/.i-have-adhd-always` (shipped in this repo). Plugins: `iso-24495` (marketplace declared in `settings.json`) and `context-mode` (add its marketplace with `claude plugin marketplace add` before enabling).

## Develop
```bash
npm ci
git config core.hooksPath .githooks   # shellcheck, eslint, gitleaks on staged files
node --test hooks/*.test.js hooks/lib/*.test.js scripts/*.test.js
```
All copied tests pass.

## Trusting a project for OpenWolf cron

The OpenWolf cron hook runs only in `~/.claude` and in projects listed in `~/.claude/openwolf-trusted.local` (one path per line; `#` starts a comment). After a `git init` that Claude runs succeeds on a folder with no `.wolf/` and no commits, the folder is added for you. To add a project yourself, run this from the project folder:

```bash
echo "$PWD" >> ~/.claude/openwolf-trusted.local
```

To find candidates, list the folders that already have OpenWolf set up:

```bash
find ~/Desktop -maxdepth 3 -type d -name .wolf -prune
```

Only add projects you created or fully trust: the hook runs that project's own `.wolf/cron-manifest.json`.

## Known gaps
- Third-party skills (`obra/superpowers` MIT, `mattpocock/skills` MIT, `timescale/pg-aiguide` Apache-2.0) are copied without their licence text.
