---
name: build-context-layer
description: Guide a user through creating a lightweight, file-based context layer (record types, relationships, evidence rules, validation, index, retrieval, consuming skills). The user defines the object types and relationships at invocation, so it fits any domain (people, projects, systems, documents, products, species, contracts, anything). Use when someone wants agents to remember objects and how they connect across sessions, track relationships with evidence, or add a context or knowledge index to a repo, even if they do not say "context layer".
compatibility: Python 3.9+ and a local folder or repository the agent can read and write.
---

# Build a lightweight context layer

Help the user build a small layer their agents can trust: Markdown records, a JSON block of
qualified relationships, a script that validates and indexes them, and rules for writing.
The value is in the user's decisions about meaning and proof, so interview before building.

The layer has no built-in domain. Which objects it holds and how they relate come only from the
user. Never assume people, projects or systems unless the user names them. If the invocation
already names the objects (for example "a context layer for suppliers, parts and contracts"),
start the data-model stage from those.

Bundled files:
- `scripts/context.py`: validate, index, find, show, section. Driven by config; copy unchanged.
- `scripts/test_context.py`: checks the script itself.
- `assets/context-config.json`: template. `types`, `relations` and `record_dirs` are
  `REPLACE_` placeholders, filled from the interview. Uppercase placeholders fail validation,
  so an unfilled template cannot pass. `statuses`, `bases` and `forbidden` are a domain-neutral
  evidence vocabulary to trim or adjust, not a default to accept.
- `assets/context-rules.md`: write rules to fill in.
- `assets/consumer-snippet.md`: how skills and agents use the layer.

## 0. Look first
Inspect the target folder: existing Markdown, skills, `AGENTS.md` or `CLAUDE.md`, `.gitignore`,
and any `context-config.json` or `scripts/context.py`. Never overwrite these; propose a merge.

Check fit. For a one-off task, or facts already authoritative in a database or CRM, say that a
layer is probably unnecessary. For many concurrent writers or per-user access control, say that
local files do not provide it.

## Interview
Ask one stage at a time, reuse what the user already said, and offer a proposed answer to react to.

1. **Questions.** Get three to five recurring questions the layer must answer. Everything below
   has to earn its place against them.
2. **Objects.** Ask what kinds of things the layer is about. If the user named them at invocation,
   confirm them. Each becomes a record type: a lowercase name (`[a-z][a-z0-9_]*`), a one-line
   meaning that separates it from the other types, and the folder its records live in. Propose
   one folder per type unless the user wants otherwise.
3. **Data model.** Relationships between those types (name, direction as source type -> target
   type, and what the link claims), statuses (where a claim stands), bases (how we know), and which
   basis can never establish which status. Start with the fewest values that answer the questions.
   Give each a one-line meaning that separates it from its neighbors.
4. **Write rules.** What is worth saving, what proof each status needs, who may write, whether
   edits need approval, and what happens when evidence conflicts. Ask for a near miss in the
   user's own domain: evidence that looks like a relationship but does not prove it, such as
   "mentioned together" not meaning "depends on".
5. **Privacy.** What is sensitive, which folders Git should ignore, whether the repo is public,
   and how ignored records get backed up.
6. **Consumers.** Which skills or agents read the layer, which write to it, and when.

Then show a short table of the six layers (data model including the object types, write rules,
validation, index, retrieval, consumers) with the choices made, and wait for a yes before
creating files.

## Build
1. Create one record folder per agreed folder. Validation fails on a missing folder, so that a
   wrong path is not mistaken for an empty layer.
2. Copy `assets/context-config.json` to the repo root. Replace every `REPLACE_` placeholder with
   the agreed types, relations and folders, and adjust the evidence vocabulary. No `REPLACE_`
   key or value may remain.
3. Copy `scripts/context.py` and `scripts/test_context.py` into the repo's `scripts/`.
4. Copy `assets/context-rules.md` to `docs/context-rules.md` and fill both placeholder sections.
5. Add `assets/consumer-snippet.md` to `AGENTS.md` or `CLAUDE.md`, and a one-line pointer in each
   consuming skill. Keep the rules in one place so they do not drift.
6. Add record folders and the index to `.gitignore` if private. Ignore rules do not untrack files
   already committed, so check with `git ls-files`.

A relationship needs two records. Create two or three from real material
the user approves, or clearly labeled synthetic ones. Show each proposed record before saving.

## Verify
Run from the repo root and report actual output:

    python3 -B scripts/test_context.py
    python3 scripts/context.py index --write
    python3 scripts/context.py validate
    python3 scripts/context.py show "<a record name>"

Then show that a bad record is rejected: on a temporary copy of the repo, set one relation to a
value outside the config and confirm a nonzero exit.

## Prove it earns its upkeep
Ask the stage 1 questions twice, with the layer and with plain file search. Compare answer
quality, effort and upkeep. Recommend extending, trimming or dropping it accordingly.

Tell the user that passing validation means well formed, not true, and that changing the config
can make existing records invalid.
