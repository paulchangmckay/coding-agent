#!/usr/bin/env bash
# Sync selected skills from github.com/mattpocock/skills (MIT) into skills/.
# usage: sync-pocock-skills.sh [--dry-run] <commit-sha>
#
# Clones upstream, checks out <commit-sha>, stages the listed skills (without
# agents/), applies scripts/pocock-patches/*.patch, prints a summary, then
# replaces skills/<name>/ for each listed skill. Writes only under skills/.
# Env overrides (for tests): POCOCK_SKILLS_REPO, POCOCK_TARGET_ROOT,
# POCOCK_PATCH_DIR, POCOCK_SKILLS (space-separated names).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${POCOCK_TARGET_ROOT:-$(cd "$SCRIPT_DIR/.." && pwd)}"
REPO="${POCOCK_SKILLS_REPO:-https://github.com/mattpocock/skills.git}"
PATCH_DIR="${POCOCK_PATCH_DIR:-$SCRIPT_DIR/pocock-patches}"
read -r -a SKILLS <<<"${POCOCK_SKILLS:-wizard prototype improve-codebase-architecture wayfinder setup-matt-pocock-skills pr research}"
MANIFEST="$ROOT/skills/UPSTREAM-pocock.md"

die() { printf 'sync-pocock-skills: %s\n' "$1" >&2; exit 1; }
usage() { printf 'usage: sync-pocock-skills.sh [--dry-run] <commit-sha>\n' >&2; exit 2; }

DRY_RUN=0
SHA=""
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    -*) usage ;;
    *) [[ -z "$SHA" ]] || usage; SHA="$arg" ;;
  esac
done
[[ "$SHA" =~ ^[0-9a-f]{7,40}$ ]] || usage
[[ -d "$ROOT/skills" ]] || die "no skills/ directory under $ROOT"
for s in "${SKILLS[@]}"; do
  [[ "$s" =~ ^[a-z0-9][a-z0-9-]*$ ]] || die "invalid skill name: $s"
done
if [[ -f "$MANIFEST" ]]; then
  grep -q '^Pinned SHA:' "$MANIFEST" || die "no 'Pinned SHA:' line in $MANIFEST"
else
  printf 'sync-pocock-skills: warning: manifest missing: %s\n' "$MANIFEST" >&2
fi

TMP="$(mktemp -d)"
NEW_DIRS=()
cleanup() {
  rm -rf "$TMP"
  local d
  for d in ${NEW_DIRS[@]+"${NEW_DIRS[@]}"}; do rm -rf "$d"; done
}
trap cleanup EXIT
UP="$TMP/up"
STAGE="$TMP/stage"

git clone -q "$REPO" "$UP" || die "clone failed: $REPO"
git -C "$UP" checkout -q "$SHA" || die "unknown commit: $SHA"
FULL_SHA="$(git -C "$UP" rev-parse HEAD)"
[[ -f "$UP/LICENSE" ]] || die "no LICENSE upstream at $SHA"

mkdir -p "$STAGE"
for s in "${SKILLS[@]}"; do
  src="$UP/skills/engineering/$s"
  [[ -f "$src/SKILL.md" ]] || die "skill not found upstream at $SHA: $s"
  cp -Rp "$src" "$STAGE/$s"
  rm -rf "$STAGE/$s/agents"
done

shopt -s nullglob
for p in "$PATCH_DIR"/*.patch; do
  patch --batch --forward -F0 -p1 -s --no-backup-if-mismatch -d "$STAGE" <"$p" || die "patch failed to apply: $(basename "$p")"
done
shopt -u nullglob

printf 'upstream %s\n' "$FULL_SHA"
for s in "${SKILLS[@]}"; do
  dst="$ROOT/skills/$s"
  if [[ ! -d "$dst" ]]; then
    printf '  %s: new (%s files)\n' "$s" "$(find "$STAGE/$s" -type f | wc -l | tr -d ' ')"
  else
    n="$(diff -rq "$STAGE/$s" "$dst" | wc -l | tr -d ' ')" || true
    printf '  %s: %s file difference(s)\n' "$s" "$n"
  fi
done

if (( DRY_RUN )); then
  printf 'dry-run: nothing written\n'
  exit 0
fi

for s in "${SKILLS[@]}"; do
  NEW_DIRS+=("${ROOT:?}/skills/.${s:?}.new")
  rm -rf "${ROOT:?}/skills/.${s:?}.new"
  cp -Rp "$STAGE/$s" "$ROOT/skills/.$s.new"
done
# wolf-debt: swap is rm then mv, not atomic; a failed mv loses one skill until git restore, move to rename-to-.old then mv then delete .old if a sync ever runs unattended
for s in "${SKILLS[@]}"; do
  rm -rf "${ROOT:?}/skills/${s:?}"
  mv "$ROOT/skills/.$s.new" "$ROOT/skills/$s"
done
# wolf-debt: LICENSE copy and manifest rewrite run after the swap and $MANIFEST.new is not in the cleanup trap, stage them with the skills if they ever fail in practice
cp "$UP/LICENSE" "$ROOT/skills/UPSTREAM-pocock-LICENSE"

if [[ -f "$MANIFEST" ]]; then
  sed "s/^Pinned SHA:.*/Pinned SHA: $FULL_SHA/" "$MANIFEST" >"$MANIFEST.new" && mv "$MANIFEST.new" "$MANIFEST"
fi
printf 'synced %s skill(s) at %s\n' "${#SKILLS[@]}" "$FULL_SHA"
