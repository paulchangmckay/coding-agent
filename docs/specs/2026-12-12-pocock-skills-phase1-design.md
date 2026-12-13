# Import Matt Pocock skills, Phase 1 (non-overlapping)

Status: approved by user in brainstorming, 2026-12-12. Tier 1.

## Goal

Bring seven skills from `github.com/mattpocock/skills` (MIT, commit `f72828b1963140a33111a18bb3c4c64ebac305bc`) into `skills/`, with a repeatable sync script and no collision with the existing process chain in CLAUDE.md §2.

## Scope

**Phase 1 (this spec):** `wizard`, `prototype`, `improve-codebase-architecture`, `wayfinder`, `setup-matt-pocock-skills`, `pr`, and `research` (a dependency of `wayfinder`; not on the user's original list).

**Phase 2 (separate cycle, not in this spec):** `tdd`, `to-tickets`, `implement-spec`, `ask-matt`. Each overlaps an existing skill. Phase 2 produces one overlap brief per pair, then a brainstorm with the user on each.

## Decisions

| # | Decision | Reason |
|---|----------|--------|
| 1 | Two phases: non-overlapping first, overlaps second | User's choice |
| 2 | Glossary file is `GLOSSARY.md` everywhere. Rename in local `domain-modeling` (`CONTEXT-FORMAT.md` becomes `GLOSSARY-FORMAT.md`) | Upstream renamed it. Matching avoids a repeat patch on every sync, and avoids two silent glossaries |
| 3 | Import upstream `research` unmodified | `wayfinder` research tickets call it |
| 4 | Provenance: manifest + MIT licence + sync script | User's choice |
| 5 | Imported skills stay opt-in. No edits to CLAUDE.md §2 or `process-routing` | None collides with the default chain |
| 6 | Keep upstream `disable-model-invocation` flags | Setup, improve and wayfinder are manual-only upstream |

## Layout

1. `skills/<name>/` for each of the 7 skills. Files copied byte-for-byte, except the patches below. `agents/openai.yaml` is dropped (Codex-only). `wizard/template.sh` keeps mode 755.
2. `skills/UPSTREAM-pocock.md`: upstream repo, pinned SHA, imported skills, local patches, known gaps.
3. `skills/UPSTREAM-pocock-LICENSE`: Matt Pocock's MIT notice, copied verbatim.
4. `scripts/sync-pocock-skills.sh` and `scripts/pocock-patches/*.patch`.

## Local patches

Each is a unified diff in `scripts/pocock-patches/`, applied after copy. The manifest lists each one.

1. **glossary-rename**: in local `domain-modeling` (and any `codebase-design` reference), `CONTEXT.md` becomes `GLOSSARY.md`, `CONTEXT-FORMAT.md` becomes `GLOSSARY-FORMAT.md`. This patch targets a local skill, not an imported one, so the script applies it to the local tree, not the upstream copy.
2. **pr-closes**: add `Closes #N` (when an issue exists) to the `pr` template.
3. **setup-claude-md-guard**: `setup-matt-pocock-skills` gets one note. In `~/.claude`, editing CLAUDE.md goes through the worktree and PR flow, never a direct edit.

**Known gaps (left as upstream wrote them):** references to `to-spec`, `implement`, `triage`, `retro`, `grill-with-docs`, `diagnosing-bugs`, `code-review` (Pocock's version), `to-tickets`, `implement-spec`, `ask-matt`. Phase 2 addresses the overlapping ones. The manifest lists all of them.

## Sync script: `scripts/sync-pocock-skills.sh [--dry-run] <sha>`

1. Shallow-clone upstream into a `mktemp -d` directory (env var `POCOCK_SKILLS_REPO` overrides the URL, so tests can use a local fixture repo).
2. For each listed skill, copy files except `agents/`.
3. Apply each patch in `scripts/pocock-patches/`. Fail loudly and write nothing if any hunk does not apply.
4. Print a per-skill summary (added, changed, removed files).
5. `--dry-run` does everything except write into `skills/`.
6. Writes only under `skills/`. Never touches `settings.json`.
7. Updates the pinned SHA in the manifest.

## Testing

1. Fixture-repo test (`scripts/tests/sync-pocock-skills.test.sh`): builds a tiny upstream repo, runs the script, asserts files copied, `agents/` dropped, patch applied, exit non-zero on a bad patch, `--dry-run` writes nothing.
2. `bash -n` and `shellcheck` on both scripts.
3. Link check: every relative markdown link inside each imported skill resolves.
4. Real dry-run against upstream `f72828b`.
5. Frontmatter check: each `SKILL.md` has `name` equal to its folder name and a `description`.

## Risks

1. **Prompt injection from upstream.** Every file is read in full before import (done for 10 of 11; `research` still to read before import). The sync script prints a diff summary on later syncs so changes get reviewed.
2. **Description collisions.** `pr` and `prototype` are model-invocable. `pr` triggers on "writing a PR body". It overlaps `requesting-code-review` lightly. The manifest notes this.
3. **Dangling references** until Phase 2.
4. **Skills load at session start.** New skills are not live until the next session.

## Out of scope

Phase 2 skills, CLAUDE.md §2 changes, `process-routing` changes, running `setup-matt-pocock-skills` in any repo, Codex support.
