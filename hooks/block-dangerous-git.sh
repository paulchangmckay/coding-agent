#!/bin/bash
# Blocks destructive git commands. Exit 2 = block (stderr goes to Claude).
# Matching is on the whole command string, so `bash -c "..."` and heredoc
# text are caught too. Each pattern stays inside one shell segment ([^;&|]*).
# Backslash-newline continuations are joined first, and every pattern is
# tried against the command as written and against a copy with all quotes
# and backslashes removed (so `git push "-f"` and `git push -''f` are caught).

block() {
  echo "BLOCKED: $1 The user has prevented you from doing this." >&2
  exit 2
}

command -v jq >/dev/null 2>&1 || block "jq is not installed, so the git safety hook cannot check this command."

INPUT=$(cat)
COMMAND=$(printf '%s' "$INPUT" | jq -er '.tool_input.command | strings' 2>/dev/null) \
  || block "the git safety hook could not read the command from its input."

S='[^;&|]*'                       # rest of one shell segment
SP='[[:space:]]'
GIT="(^|[^[:alnum:]_.-])git${SP}(${S}${SP})?"   # `git`, any global options, then the subcommand
END="(${SP}|\$|[;&|\"'])"            # end of a flag token

# Matched case-insensitively, anywhere in the command
CI_PATTERNS=(
  "commit\.gpgsign=(false|no|off|0)"
  "core\.hookspath"
)

DANGEROUS_PATTERNS=(
  # Anywhere: hook and signing bypasses, including abbreviated long options
  "--no-verify"
  "--no-gpg-sign"
  "--no-v(e(r(i(f(y)?)?)?)?)?${END}"
  "--no-g(p(g(-(s(i(g(n)?)?)?)?)?)?)?${END}"
  # commit -n (alone or in a short-flag cluster)
  "${GIT}commit${S}${SP}-[[:alpha:]]*n[[:alpha:]]*${END}"
  # force push
  "${GIT}push${S}${SP}-[[:alpha:]]*f[[:alpha:]]*${END}"
  "${GIT}push${S}${SP}--force"
  "${GIT}push${S}${SP}--mirror"
  "${GIT}push${S}${SP}\+[^[:space:]]"
  # hard reset
  "${GIT}reset${S}${SP}--hard"
  # forced clean
  "${GIT}clean${S}${SP}-[[:alpha:]]*f[[:alpha:]]*${END}"
  "${GIT}clean${S}${SP}--force"
  # force-delete a branch
  "${GIT}branch${S}${SP}-[[:alpha:]]*D[[:alpha:]]*${END}"
  "${GIT}branch${S}${SP}-[[:alpha:]]*(df|fd)[[:alpha:]]*${END}"
  "${GIT}branch${S}${SP}(--delete|-d)${SP}(${S}${SP})?(--force|-f)${END}"
  "${GIT}branch${S}${SP}(--force|-f)${SP}(${S}${SP})?(--delete|-d)${END}"
  # discard the working tree
  "${GIT}checkout${S}${SP}(--${SP}+)?\.${END}"
  "${GIT}restore${S}${SP}\.${END}"
  # drop every stash
  "${GIT}stash${SP}+clear"
)

JOINED=${COMMAND//$'\\\n'/ }
NORMALISED=$(printf '%s' "$JOINED" | tr -d "\"'\\\\")

for text in "$JOINED" "$NORMALISED"; do
  for pattern in "${DANGEROUS_PATTERNS[@]}"; do
    if printf '%s\n' "$text" | grep -qE -e "$pattern"; then
      block "'$COMMAND' matches dangerous pattern '$pattern'."
    fi
  done
  for pattern in "${CI_PATTERNS[@]}"; do
    if printf '%s\n' "$text" | grep -qiE -e "$pattern"; then
      block "'$COMMAND' matches dangerous pattern '$pattern'."
    fi
  done
done

exit 0
