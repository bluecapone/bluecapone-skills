#!/usr/bin/env bash
# install.sh - set up the long-term-effect rule on this machine, at user scope.
# Usage: install.sh   add the preset skills that are missing, write the always-on rule, check
# Needs node/npx and network access to GitHub. Safe to run again.
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS=(npx -y skills@latest)

POCOCK=(codebase-design domain-modeling improve-codebase-architecture)
OSMANI=(deprecation-and-migration code-simplification api-and-interface-design documentation-and-adrs)
BLUECAPONE=(long-term-effect)

installed() {
  [ -e "$HOME/.agents/skills/$1" ] || [ -e "$HOME/.claude/skills/$1" ]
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

check() {
  local missing=() n
  for n in "${POCOCK[@]}" "${OSMANI[@]}" "${BLUECAPONE[@]}"; do
    installed "$n" || missing+=("$n")
  done
  if [ ${#missing[@]} -gt 0 ]; then
    echo "missing skills: ${missing[*]}" >&2
    exit 1
  fi
}

add_missing mattpocock/skills "${POCOCK[@]}"
add_missing addyosmani/agent-skills "${OSMANI[@]}"
add_missing bluecapone/bluecapone-skills "${BLUECAPONE[@]}"
write_rule
check
echo "OK. The rule applies from the next session."
