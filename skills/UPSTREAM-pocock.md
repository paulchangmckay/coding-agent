# Upstream: Matt Pocock skills

Source: https://github.com/mattpocock/skills (MIT, see `UPSTREAM-pocock-LICENSE`)
Pinned SHA: dc4eb4d7e5e8c7a6720fb10d7823984ad11b49bf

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
