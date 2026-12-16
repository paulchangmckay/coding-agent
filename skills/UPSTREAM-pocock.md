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

## Known gaps (not imported)

Referenced by the imported skills, but not installed: `to-spec`, `triage`, `grill-with-docs` (in `setup-matt-pocock-skills`), and `to-tickets` (also in `setup-matt-pocock-skills`). Until installed, a reference to them fails or is skipped as the upstream text says.

Not referenced by the imported skills; they come with the Phase 2 skills or stay out: `implement`, `retro`, `diagnosing-bugs`, `code-review` (Pocock's two-axis version, not the built-in), `implement-spec`, `ask-matt`, `tdd`. Phase 2 covers `to-tickets`, `implement-spec`, `ask-matt` and `tdd`.

## File mode

`wizard/template.sh` stays mode 644 on purpose: upstream ships it that way, and the wizard skill copies it to a new path rather than running it in place. Do not change it to 755 in the sync.

## Overlap note

`pr` overlaps lightly with `requesting-code-review`. It stays manual so default PR flows do not change.

`research` overlaps the plugin skill `anthropic-skills:deep-research`. Both are model-invocable and trigger on "research a topic". `research` writes a file into the repo and starts a background agent. deep-research writes a report. Keep `research` only because wayfinder calls it.

`prototype` overlaps lightly with the `PROTOTYPE:` mode in `senior-engineering-partner`. Accepted because prototype's description is narrow (a throwaway program that answers one design question).
