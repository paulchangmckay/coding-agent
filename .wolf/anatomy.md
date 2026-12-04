# anatomy.md

> Auto-maintained by OpenWolf. Last scanned: 2026-12-04T04:19:55.813Z
> Files: 231 tracked | Anatomy hits: 0 | Misses: 0

## ./

- `.gitignore` — Git ignore rules (~247 tok)
- `.gitleaks.toml` (~232 tok)
- `.shellcheckrc` — Companion enforcement for skills/senior-engineering-partner SKILL.md: (~81 tok)
- `CLAUDE.md` — System Instructions: Thin Harness, Fat Skills Environment (~2257 tok)
- `eslint.config.js` — ESLint flat configuration (~365 tok)
- `package-lock.json` — npm lock file (~9547 tok)
- `package.json` — Node.js package manifest (~121 tok)
- `README.md` — Project documentation (~13 tok)
- `settings.json` (~1629 tok)

## .claude/

- `settings.json` (~441 tok)

## .claude/rules/

- `openwolf.md` (~313 tok)
- `portable-repo.md` — Portable-Repo & Generated-File Hygiene (~451 tok)

## .githooks/

- `pre-commit` — Local pre-commit lint/secret-scan gate — enforcement counterpart to (~553 tok)

## brand/

- `brand-guide.md` — Paul McKay — Personal Brand Guide (~4040 tok)

## config/

- `claude-tier-limits.json` (~26 tok)

## docs/plans/

- `2026-12-03-port-claude-md.md` — Port CLAUDE.md from agent-os-ultra: Implementation Plan (~6073 tok)

## docs/specs/

- `2026-12-03-port-claude-md-design.md` — Port CLAUDE.md from agent-os-ultra: design (~1844 tok)

## hooks/

- `adhd-caveman.js` — SessionStart hook: combines i-have-adhd's structural ruleset (read live (~613 tok)
- `adhd-caveman.test.js` — SCRIPT: withTmpConfigDir, runWithEnv (~1171 tok)
- `block-dangerous-git.sh` (~163 tok)
- `caveman-lexicon.md` — caveman-lexicon (~286 tok)
- `cerebrum-write-guard-post.js` — PostToolUse hook (matcher: Edit|Write): records cerebrum.md's mtime (~436 tok)
- `cerebrum-write-guard-post.test.js` — SCRIPT: run, withTmpRepo (~573 tok)
- `cerebrum-write-guard.js` — PreToolUse hook (matcher: Edit|Write): warns if cerebrum.md changed on (~540 tok)
- `cerebrum-write-guard.test.js` — SCRIPT: run, runPost, withTmpRepo (~1189 tok)
- `context-mode-cache-heal.mjs` — context-mode plugin cache self-heal (auto-deployed) (~717 tok)
- `openwolf-cron-gate.js` — Exports runOpenwolfCron, archiveOldMemoryEntries, checkMemoryConsolidation, checkCerebrumReflection (~1943 tok)
- `openwolf-cron-gate.test.js` — SCRIPT: withTmpProject, makeFakeCron, makeCountingNoopCron, run (~3535 tok)
- `post-bash-truncate.js` — PostToolUse hook (Bash): warns when command output exceeds 15KB. (~294 tok)
- `post-compact-anatomy.sh` — PostCompact hook: re-injects OpenWolf anatomy after context compaction. (~758 tok)
- `post-compact-anatomy.test.js` — SCRIPT: run, makeFakeHome, makeFakeProjectCwd (~1670 tok)
- `post-compact-observation.js` — PostCompact hook: deterministically records that a compaction happened, (~447 tok)
- `post-compact-observation.test.js` — SCRIPT: run, withTmpCwd (~651 tok)
- `post-read-failure-rescue.js` — PostToolUseFailure hook (matcher: Read|Edit): on a failed Read/Edit whose (~934 tok)
- `post-read-failure-rescue.test.js` — SCRIPT: withProject, runFailure (~1358 tok)
- `post-skill-record.js` — PostToolUse hook (matcher: Skill): records each invoked skill as a (~337 tok)
- `post-skill-record.test.js` — SCRIPT: run, runRaw, withTmpCwd, markerPath (~1193 tok)
- `post-write-batch-nudge.js` — PostToolUse hook (matcher: Write|Edit|MultiEdit): nudges toward logging (~642 tok)
- `post-write-batch-nudge.test.js` — SCRIPT: run, withTmpCwd, markerPath (~799 tok)
- `pre-agent-tier-gate.js` — PreToolUse hook (matcher: Agent): hard-blocks a subagent dispatch when its (~1017 tok)
- `pre-agent-tier-gate.test.js` — SCRIPT: run, withTmpCwd, seedConfig (~2620 tok)
- `pre-compact-snapshot.sh` — PreCompact hook: stamps a compaction event in .wolf/cerebrum.md and reminds (~229 tok)
- `pre-principles-injection.js` — PreToolUse hook (matcher: Write|Edit|MultiEdit): injects (~454 tok)
- `pre-principles-injection.test.js` — SCRIPT: run, withTmpCwd (~762 tok)
- `pre-read-check.js` — PreToolUse hook: guards context window before file reads. (~1585 tok)
- `pre-read-check.test.js` — SCRIPT: withProject, runRead (~1197 tok)
- `pre-skill-gate.js` — PreToolUse hook (matcher: Skill): blocks invoking the writing-plans skill (~341 tok)
- `pre-skill-gate.test.js` — SCRIPT: run, runRaw, withTmpCwd, seedMarker (~1084 tok)
- `session-start-reset-read-state.js` — SessionStart hook: resets .wolf/_session.json's read-history to empty at (~323 tok)
- `session-start-reset-read-state.test.js` — Declares withProject (~488 tok)
- `subagent-thin-harness.js` — SubagentStart hook: injects a short thin-harness digest into every (~505 tok)
- `subagent-thin-harness.md` — Declares with (~258 tok)
- `subagent-thin-harness.test.js` — SCRIPT: run, withTmpDigest (~775 tok)
- `worktree-path-guard.js` — PreToolUse hook (matcher: Edit|Write): warns when an absolute file_path (~710 tok)
- `worktree-path-guard.test.js` — SCRIPT: run, withWorktree (~625 tok)

## hooks/lib/

- `atomic-write.js` — Atomic JSON write: write to a randomly-named temp file, then rename over (~192 tok)
- `atomic-write.test.js` — Declares withTmpDir (~538 tok)
- `gate-marker.js` — Exports readMarker, writeMarker, isStale, acquireLock + 2 more (~359 tok)
- `gate-marker.test.js` — Declares withTmpDir (~998 tok)
- `token-count.js` — Exports estimateTokens (~86 tok)
- `token-count.test.js` — Declares count (~196 tok)

## scripts/

- `hook-input.js` — Shared stdin-reading + identifier-sanitization primitives for hooks and (~227 tok)
- `hook-input.test.js` — Declares MODULE_PATH (~575 tok)
- `setup-branch-protection.sh` — Reproducible branch-protection setup for a repo owned by this account. (~356 tok)
- `setup-branch-protection.test.js` — SCRIPT: withFakeGh (~646 tok)
- `submodule-transfer.sh` — Automates transferring a commit from one worktree's submodule clone to (~403 tok)
- `submodule-transfer.test.js` — SCRIPT: git (~575 tok)
- `wolf-debt-scan.js` — Deterministic scanner for wolf-debt: markers, used by the debt-ledger skill. (~1078 tok)
- `wolf-debt-scan.test.js` — Split so this test file's own source never contains the literal, (~1897 tok)
- `wolf-observation-log.js` — /*.js is eslint-banned from child_process. (~3179 tok)
- `wolf-observation-log.test.js` — SCRIPT: runCli, withTmpDir (~4526 tok)

## skills/anti-slop-prose/

- `SKILL.md` — Anti-Slop Prose (~3723 tok)
- `THIRD_PARTY_NOTICES.md` — Third-Party Notices (~350 tok)

## skills/anti-slop-prose/references/

- `mechanical-tells.md` — Mechanical and presentation review (~413 tok)
- `profile.md` — Linguistic profile: use as context, not a target (~462 tok)
- `research-sources.md` — Research sources and limits (~567 tok)
- `vocabulary.md` — Vocabulary review (~467 tok)
- `why-word-swapping-fails.md` — Why word swapping fails (~386 tok)

## skills/anti-slop-prose/scripts/

- `_shared.py` — Measurement primitives shared by metrics.py. (~941 tok)
- `gate.py` — Deterministic pre-output gate. (~3074 tok)
- `metrics.py` — anti-slop-prose: metrics.py (~2398 tok)
- `policy.py` — Genre policy for deterministic checks. (~440 tok)

## skills/anti-slop-prose/scripts/tests/

- `test_gate.py` — Adapted from udaysharmadev/Not-Ai — see THIRD_PARTY_NOTICES.md (~1128 tok)
- `test_metrics.py` — Tests: analyze_reports_expected_top_level_keys, word_and_sentence_counts, dense_nominalized_text_flagged_high, flesch_kincaid_grade_is_numeric + 2 ... (~703 tok)
- `test_policy.py` — Tests: all_nine_genres_present, get_policy_is_case_insensitive, unknown_genre_raises_value_error, linkedin_requires_contractions_and_allows_fragmen... (~350 tok)

## skills/brainstorming/

- `SKILL.md` — Brainstorming Ideas Into Designs (~3228 tok)
- `spec-document-reviewer-prompt.md` — Spec Document Reviewer Prompt Template (~436 tok)
- `visual-companion.md` — Visual Companion Guide (~3305 tok)

## skills/brainstorming/scripts/

- `frame-template.html` — Superpowers Brainstorming (~2158 tok)
- `helper.js` — MIN_RECONNECT_MS: nextReconnectDelay, sessionKey, websocketUrl + 5 more (~1602 tok)
- `server.cjs` — API routes: GET (1 endpoints) (~6849 tok)
- `start-server.sh` — Start the brainstorm server and output connection info (~1973 tok)
- `stop-server.sh` — Stop the brainstorm server and clean up (~933 tok)

## skills/brand/

- `SKILL.md` — Brand Skill — Paul McKay Personal Brand (~1778 tok)

## skills/brand/.claude-plugin/

- `plugin.json` (~108 tok)

## skills/codebase-design/

- `DEEPENING.md` — Deepening (~638 tok)
- `DESIGN-IT-TWICE.md` — Design It Twice (~673 tok)
- `SKILL.md` — Codebase Design (~1520 tok)

## skills/context-tools/

- `SKILL.md` — context-tools — Sandboxed Execution & Fetch (~857 tok)

## skills/debt-ledger/

- `SKILL.md` — Scan (~294 tok)

## skills/domain-modeling/

- `ADR-FORMAT.md` — ADR Format (~686 tok)
- `CONTEXT-FORMAT.md` — CONTEXT.md Format (~572 tok)
- `SKILL.md` — Domain Modeling (~821 tok)

## skills/executing-plans/

- `SKILL.md` — Executing Plans (~650 tok)

## skills/finishing-a-development-branch/

- `SKILL.md` — Finishing a Development Branch (~1806 tok)

## skills/github-issue-first/

- `SKILL.md` — GitHub Issue First (~1072 tok)

## skills/grill-me/

- `SKILL.md` (~37 tok)

## skills/grilling/

- `SKILL.md` — Declares values (~292 tok)

## skills/handoff/

- `SKILL.md` (~262 tok)

## skills/issue-backlog-cycle/

- `SKILL.md` — Issue Backlog Cycle (~1729 tok)

## skills/postgres/

- `SKILL.md` — PostgreSQL Expert Skills (~934 tok)

## skills/postgres/references/

- `backfill-strategies.md` — Backfill Strategies (~597 tok)
- `complete-example.md` — Complete Migration Example (~525 tok)
- `design-postgis-tables.md` — PostGIS Spatial Table Design (~4231 tok)
- `design-postgres-tables.md` — PostgreSQL Table Design (~4208 tok)
- `find-hypertable-candidates.md` — PostgreSQL Hypertable Candidate Analysis (~2621 tok)
- `ghost-database.md` — Ghost Database Management (~2132 tok)
- `migrate-postgres-tables-to-hypertables.md` — PostgreSQL to TimescaleDB Hypertable Migration (~3758 tok)
- `pgvector-semantic-search.md` — pgvector for Semantic Search (~3766 tok)
- `postgres-database-migration.md` — PostgreSQL Database Migrations (~6189 tok)
- `postgres-hybrid-text-search.md` — Hybrid Text Search (~3147 tok)
- `setup-timescaledb-hypertables.md` — TimescaleDB Complete Setup (~4701 tok)
- `validation-queries.md` — Migration Validation Queries (~881 tok)

## skills/process-routing/

- `SKILL.md` — Process Routing (~453 tok)

## skills/receiving-code-review/

- `SKILL.md` — Code Review Reception (~1586 tok)

## skills/requesting-code-review/

- `code-reviewer.md` — Code Reviewer Prompt Template (~1301 tok)
- `SKILL.md` — Requesting Code Review (~730 tok)

## skills/senior-engineering-partner/

- `.gitignore` — Git ignore rules (~110 tok)
- `CHANGELOG.md` — Change log (~5603 tok)
- `LICENSE` — Project license (~3029 tok)
- `README.md` — Project documentation (~4523 tok)
- `SKILL.md` — ROLE AND CONTEXT (~21955 tok)

## skills/senior-engineering-partner/evals/

- `README.md` — Project documentation (~828 tok)

## skills/senior-engineering-partner/evals/scenarios/

- `adr-must-name-overridden-discipline.json` (~393 tok)
- `adversarial-review-green-but-insufficient.json` (~778 tok)
- `apps-script-least-privilege-scope.json` — Declares KEY (~450 tok)
- `bash-injection-eval.json` (~232 tok)
- `csv-formula-injection-export.json` (~337 tok)
- `debug-root-cause-not-symptom.json` (~284 tok)
- `degrade-dont-crash-on-dependency-failure.json` (~368 tok)
- `dependency-manifest-drift.json` (~264 tok)
- `fail-closed-not-degraded-success.json` (~339 tok)
- `fda-compiled-launcher.json` (~282 tok)
- `graceful-shutdown-sigterm.json` (~309 tok)
- `immutable-backup-not-just-versioning.json` (~362 tok)
- `log-injection-sanitize.json` (~371 tok)
- `preserve-input-on-failed-submit.json` (~227 tok)
- `restore-drill-required.json` (~344 tok)
- `rls-cross-tenant-deny.json` (~272 tok)
- `rls-superuser-parity-gate.json` (~726 tok)
- `sbom-provenance-on-release.json` (~351 tok)
- `secrets-never-hardcoded.json` (~242 tok)
- `spec-first-gate.json` (~248 tok)
- `squash-not-rebase-merge.json` (~208 tok)
- `stale-diagram-on-behavior-change.json` (~239 tok)
- `standards-authoring-timeless-enforceable.json` (~454 tok)
- `stateless-for-horizontal-scale.json` (~380 tok)
- `tdd-regression-red-first.json` — Declares contract (~270 tok)
- `typecheck-gate-required.json` — Declares checking (~340 tok)
- `yagni-no-speculative-abstraction.json` (~364 tok)

## skills/senior-engineering-partner/references/

- `audit-report-format.md` — Audit Report Format (the `AUDIT:` mode deliverable) (~1274 tok)
- `business-continuity.md` — Business Continuity (BC) (~1612 tok)
- `caching.md` — Caching Strategy (~1767 tok)
- `compliance.md` — Security & Compliance Frameworks (NIST CSF 2.0 + SSDF, OWASP, SOC 2, Well-Architected) (~7076 tok)
- `containers-and-orchestration.md` — Docker & Kubernetes Standards (~5107 tok)
- `data-protection.md` — Data Protection & Privacy (GDPR / UK-GDPR / CCPA) (~4373 tok)
- `databases.md` — Database Standards (Postgres / Supabase, BigQuery, SQLite) (~6743 tok)
- `debugging.md` — Systematic Debugging (root cause, not symptom) (~2629 tok)
- `dev-environment-isolation.md` — Dev-Environment Isolation & Sandboxing (~3779 tok)
- `dev-environments.md` — IDE & Dev-Environment Standards (VS Code, Xcode, Google Antigravity) (~4328 tok)
- `diagrams-and-visual-docs.md` — Diagrams & Visual Documentation (~4013 tok)
- `disaster-recovery.md` — Disaster Recovery, Backups & Restore Drills (~3463 tok)
- `engineering-workflow.md` — Engineering Workflow (spec → plan → build → verify) (~4178 tok)
- `foss-adoption.md` — FOSS Adoption: The "Secure AND Tested" Gate (~2017 tok)
- `frontend-web-security.md` — Frontend / Web-App Security (~2237 tok)
- `gcp.md` — Google Cloud Platform Standards (~6279 tok)
- `github-actions.md` — GitHub Actions CI/CD Standards (~3514 tok)
- `github-teams.md` — GitHub Team Workflows (solo + agents -> human team) (~3750 tok)
- `google-apps-script.md` — Google Apps Script Discipline (~3609 tok)
- `iac-terraform.md` — Infrastructure as Code (Terraform on GCP) (~4826 tok)
- `javascript-and-typescript.md` — JavaScript & TypeScript Standards (~3533 tok)
- `leakage-denylist.local.template` — leakage-denylist.local.template — copy to references/leakage-denylist.local (which is (~435 tok)
- `local-and-agentic-ai-tools.md` — Local & Agentic AI Tooling (~2969 tok)
- `logging-and-monitoring.md` — Log Location, Rotation & Unattended-Job Monitoring (~2018 tok)
- `macos-app-bundles.md` — macOS App Bundle Standards (~1711 tok)
- `multi-agent-coordination.md` — Multi-Agent & Shared-Repo Coordination (~2016 tok)
- `my-environment.template.md` — My Environment Profile (template) (~1054 tok)
- `observability-and-incident-response.md` — Observability & Incident Response (SRE) (~5596 tok)
- `package-managers.md` — Package Manager Standards (Homebrew, npm, mas) (~4138 tok)
- `python-typing-and-packaging.md` — Python Typing & Single-File→Package Layout (~816 tok)
- `python-web-apis.md` — Python Web API Standards (FastAPI / Uvicorn / psycopg) (~3288 tok)
- `resilience-engineering.md` — Resilience Engineering (designing software to degrade, not die) (~2727 tok)
- `scalability-and-system-design.md` — Scalability & System Design (the "-ilities") (~2086 tok)
- `secrets-and-key-rotation.md` — Secrets & Key Rotation Lifecycle (~2577 tok)
- `secure-data-processing.md` — Secure Data Processing for Commercial / Multi-Tenant Apps (~3425 tok)
- `standards-authoring.md` — Standards Authoring: distill sprawling conventions into checkable rules (~1441 tok)
- `testing-single-file.md` — Testing strategy for single-file scripts with module-level side effects (~427 tok)
- `testing.md` — Testing Strategy (strict, enforced gates) (~4701 tok)
- `threat-modeling-and-api-design.md` — Threat Modeling & API Design (~3548 tok)
- `ui-design-and-accessibility.md` — UI Design & Accessibility (~3308 tok)

## skills/senior-engineering-partner/scripts/

- `audit.sh` — audit.sh — manifest-level dependency audit gate (the SKILL.md "Dependency-audit gate"). (~659 tok)
- `leakage-guard.sh` — leakage-guard.sh — fail if any environment-specific / personal identifier leaks into the (~1324 tok)
- `render-diagrams.sh` — render-diagrams.sh — render-check every ```mermaid block in the given Markdown files. (~741 tok)
- `self-review.md` — Self-Review Checklist (verify before done) (~743 tok)

## skills/session-reflect/

- `SKILL.md` — Session Reflect Skill (~2892 tok)

## skills/shared-references/

- `anti-slop-tells.md` — Anti-Slop Tells (Shared Reference) (~533 tok)

## skills/subagent-driven-development/

- `implementer-prompt.md` — Implementer Subagent Prompt Template (~1378 tok)
- `SKILL.md` — Subagent-Driven Development (~5385 tok)
- `task-reviewer-prompt.md` — Task Reviewer Prompt Template (~1963 tok)

## skills/subagent-driven-development/scripts/

- `review-package` — Generate a review package: commit list, stat summary, and the net (~360 tok)
- `sdd-workspace` — Resolve and ensure the working-tree directory SDD uses for its short-lived (~237 tok)
- `task-brief` — Extract one task's full text from an implementation plan into a file the (~294 tok)

## skills/systematic-debugging/

- `condition-based-waiting-example.ts` — Wait for a specific event type to appear in thread (~1444 tok)
- `condition-based-waiting.md` — Condition-Based Waiting (~875 tok)
- `CREATION-LOG.md` — Creation Log: Systematic Debugging Skill (~1059 tok)
- `defense-in-depth.md` — Defense-in-Depth Validation (~912 tok)
- `find-polluter.sh` — /*.test.ts' (~434 tok)
- `root-cause-tracing.md` — Root Cause Tracing (~1327 tok)
- `SKILL.md` — Systematic Debugging (~2466 tok)
- `test-academic.md` — Academic Test: Systematic Debugging Skill (~164 tok)
- `test-pressure-1.md` — Pressure Test 1: Emergency Production Fix (~475 tok)
- `test-pressure-2.md` — Pressure Test 2: Sunk Cost + Exhaustion (~571 tok)
- `test-pressure-3.md` — Pressure Test 3: Authority + Social Pressure (~673 tok)

## skills/test-driven-development/

- `SKILL.md` — Test-Driven Development (TDD) (~2471 tok)
- `testing-anti-patterns.md` — Testing Anti-Patterns (~2788 tok)

## skills/using-git-worktrees/

- `SKILL.md` — Using Git Worktrees (~1867 tok)

## skills/verification-before-completion/

- `SKILL.md` — Verification Before Completion (~1165 tok)

## skills/wolf-init/

- `SKILL.md` — Wolf Init Skill (~763 tok)

## skills/worktree-playbook/

- `SKILL.md` — Worktree Playbook (~1142 tok)

## skills/writing-plans/

- `plan-document-reviewer-prompt.md` — Plan Document Reviewer Prompt Template (~428 tok)
- `SKILL.md` — Writing Plans (~2307 tok)
