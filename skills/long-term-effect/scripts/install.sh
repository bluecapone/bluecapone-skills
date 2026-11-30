#!/usr/bin/env bash
# install.sh - set up the long-term-effect rule on this machine, at user scope.
# Usage: install.sh           check; add the preset skills that are missing; write the rule; check again
#        install.sh --check   report what is installed and what is missing; change nothing
# Needs node/npx and network access to GitHub. Safe to run again.
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS=(npx -y skills@latest)

POCOCK=(codebase-design domain-modeling improve-codebase-architecture)
OSMANI=(deprecation-and-migration code-simplification api-and-interface-design documentation-and-adrs)
BLUECAPONE=(long-term-effect)

installed() {
  [ -f "$HOME/.agents/skills/$1/SKILL.md" ] || [ -f "$HOME/.claude/skills/$1/SKILL.md" ]
}

# Adds only what is missing: an installed skill may be a dotfiles link, and
# npx skills would replace the link with a copy.
add_missing() {
  local source="$1"; shift
  local args=() n
  for n in "$@"; do
    installed "$n" || args+=(--skill "$n")
  done
  if [ ${#args[@]} -gt 0 ]; then
    "${SKILLS[@]}" add "$source" -g -a claude-code -y "${args[@]}"
  fi
}

# The skills load on demand; the rule must be in context in every session.
write_rule() {
  local dir
  for dir in "$HOME/.claude" "$HOME/.omp/agent"; do
    [ -d "$dir" ] || continue
    mkdir -p "$dir/rules"
    cp -f "$SKILL_DIR/rule.md" "$dir/rules/long-term-effect.md"
    echo "rule: $dir/rules/long-term-effect.md"
  done
}

# Prints the state of every preset skill and rule copy. Returns 1 when one is missing or outdated.
check() {
  local bad=0 n dir
  for n in "${POCOCK[@]}" "${OSMANI[@]}" "${BLUECAPONE[@]}"; do
    if installed "$n"; then echo "installed: $n"; else echo "missing:   $n"; bad=1; fi
  done
  for dir in "$HOME/.claude" "$HOME/.omp/agent"; do
    [ -d "$dir" ] || continue
    if cmp -s "$SKILL_DIR/rule.md" "$dir/rules/long-term-effect.md" 2>/dev/null; then
      echo "installed: $dir/rules/long-term-effect.md"
    else
      echo "missing:   $dir/rules/long-term-effect.md (absent or outdated)"; bad=1
    fi
  done
  return $bad
}

case "${1:-}" in
  ""|--check) ;;
  *) echo "usage: install.sh [--check]" >&2; exit 2 ;;
esac

if check; then
  echo "OK. Nothing to install."
  exit 0
fi
[ "${1:-}" != --check ] || exit 1

add_missing mattpocock/skills "${POCOCK[@]}"
add_missing addyosmani/agent-skills "${OSMANI[@]}"
add_missing bluecapone/bluecapone-skills "${BLUECAPONE[@]}"
write_rule
echo "After install:"
check
echo "OK. The rule applies from the next session."
