#!/usr/bin/env bash
# PreCompact hook: stamps a compaction event in .wolf/cerebrum.md and reminds
# Claude to preserve key session findings before context is wiped.

set -euo pipefail

CEREBRUM="${CLAUDE_CWD:-.}/.wolf/cerebrum.md"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

if [ -f "$CEREBRUM" ]; then
    printf '\n\n---\n## Compaction event: %s\nContext window was compacted here. Review the session and capture any key findings, decisions, or patterns that should persist.\n' "$TIMESTAMP" >> "$CEREBRUM"
fi

printf '{"hookSpecificOutput":{"hookEventName":"PreCompact","additionalContext":"[OpenWolf] Context about to compact. Before continuing: write any key findings, bug discoveries, or architectural decisions from this session to .wolf/cerebrum.md so they survive the compact."}}\n'


exit 0
