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

## Known gaps
- Third-party skills (`obra/superpowers` MIT, `mattpocock/skills` MIT, `timescale/pg-aiguide` Apache-2.0) are copied without their licence text.
