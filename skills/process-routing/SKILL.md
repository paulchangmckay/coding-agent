---
name: process-routing
description: "Use when deciding which specialist skill owns work outside the core lifecycle in CLAUDE.md §2: security audits, threat modeling or compliance, grilling a plan that did not come from brainstorming, module interface design, domain terms or ADRs, Postgres work, or a mid-task handoff."
---

# Process Routing

CLAUDE.md §2 holds the core lifecycle. This table holds the specialist routes. Each row names the trigger, the owner, and the caveats that keep it from colliding with a neighbour.

| When | Invoke | Caveats |
|------|--------|---------|
| Security posture, threat modeling, compliance | `senior-engineering-partner` with `AUDIT:` | Wins over any `security-auditor` route. Refs: `threat-modeling-and-api-design.md`, `secrets-and-key-rotation.md`, `frontend-web-security.md`. |
| A plan or design with soft spots that did not come through brainstorming | `grilling` (auto) or `/grill-me` | One question at a time, each with a recommended answer, never a bulk list. |
| Designing or evaluating a module's interface, seam, or "is this deep enough" | `codebase-design` | Vocabulary: interface, seam, adapter, deletion test. Use alongside `senior-engineering-partner` `REVIEW:`/`EXPLAIN:`. |
| Pinning down domain terms or recording a hard-to-reverse decision | `domain-modeling` | Writes `GLOSSARY.md` and `docs/adr/`. |
| Postgres, TimescaleDB or PostGIS schema, indexing, search, migrations | `postgres` (external, `timescale/pg-aiguide`) | Leads on schema, indexing, types and migrations. `senior-engineering-partner` `AUDIT:` and the injection floor still apply on top. |
| Passing live task context to a fresh agent mid-task | `/handoff` | Writes to `.wolf/handoffs/`. Not `session-reflect`, which is a durable end-of-session cerebrum update, not a baton pass. |
