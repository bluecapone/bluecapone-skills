#!/usr/bin/env bash
# install.sh - set up the ai-strategy skill and rule on this machine, at user scope.
# Usage: install.sh           check; copy this skill and the rule; check again
#        install.sh --check   report what is installed and what is missing; change nothing
# Needs only bash. Safe to run again. Never writes through a link or into a read-only target.
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RULE_NAME=ai-strategy.md
HARNESSES=("$HOME/.claude" "$HOME/.omp/agent")
RELATED=(what-skill long-term-effect implement-spec)
# This skill is copied from where the script runs, not fetched: running a newer clone updates the installed copy.
SELF="$HOME/.claude/skills/ai-strategy"

HINT="add skills/ai-strategy/rule.md to the dotfiles repo as rules/$RULE_NAME instead"

installed() {
  [ -f "$HOME/.agents/skills/$1/SKILL.md" ] || [ -f "$HOME/.claude/skills/$1/SKILL.md" ]
}

# A link (nix-managed dotfiles) or a read-only target: copying would fail or write through the link.
blocked_path() {
  local path="$1" parent
  [ -L "$path" ] && return 0
  if [ -e "$path" ]; then
    [ ! -w "$path" ]
    return
  fi
  parent="$(dirname "$path")"
  while [ ! -e "$parent" ] && [ "$parent" != / ]; do parent="$(dirname "$parent")"; done
  [ -L "$parent" ] || [ ! -w "$parent" ]
}

rule_blocked() {
  local dir="$1"
  [ -L "$dir/rules" ] || blocked_path "$dir/rules/$RULE_NAME"
}

self_current() {
  diff -rq "$SKILL_DIR" "$SELF" >/dev/null 2>&1
}

self_blocked() {
  [ -L "$SELF" ] || blocked_path "$SELF"
}

write_self() {
  self_current && return
  if self_blocked; then
    echo "blocked:   $SELF is a link or read-only; update the dotfiles repo instead"
    return
  fi
  mkdir -p "$SELF"
  find "$SELF/" -mindepth 1 -delete
  cp -R "$SKILL_DIR/." "$SELF/"
  echo "skill: $SELF"
}

# The skill loads on demand; the rule must be in context in every session.
write_rule() {
  local dir
  for dir in "${HARNESSES[@]}"; do
    [ -d "$dir" ] || continue
    if cmp -s "$SKILL_DIR/rule.md" "$dir/rules/$RULE_NAME" 2>/dev/null; then continue; fi
    if rule_blocked "$dir"; then
      echo "blocked:   $dir/rules/$RULE_NAME is a link or read-only; $HINT"
      continue
    fi
    mkdir -p "$dir/rules"
    cp -f "$SKILL_DIR/rule.md" "$dir/rules/$RULE_NAME"
    echo "rule: $dir/rules/$RULE_NAME"
  done
}

# Prints the state of this skill, each rule copy and the related skills. Returns 1 when this skill or a rule copy is missing, outdated or blocked.
check() {
  local bad=0 dir n
  if self_current; then
    echo "installed: ai-strategy"
  elif self_blocked; then
    echo "blocked:   ai-strategy at $SELF is a link or read-only and differs; update the dotfiles repo"; bad=1
  else
    echo "missing:   ai-strategy (absent or outdated)"; bad=1
  fi
  for dir in "${HARNESSES[@]}"; do
    [ -d "$dir" ] || continue
    if cmp -s "$SKILL_DIR/rule.md" "$dir/rules/$RULE_NAME" 2>/dev/null; then
      echo "installed: $dir/rules/$RULE_NAME"
    elif rule_blocked "$dir"; then
      echo "blocked:   $dir/rules/$RULE_NAME is a link or read-only and differs; $HINT"; bad=1
    else
      echo "missing:   $dir/rules/$RULE_NAME (absent or outdated)"; bad=1
    fi
  done
  for n in "${RELATED[@]}"; do
    if installed "$n"; then echo "related:   $n installed"; else echo "related:   $n not installed (optional; this script never installs it)"; fi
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

write_self
write_rule
echo "After install:"
if check; then
  echo "OK. The rule applies from the next session."
else
  echo "Not complete: fix the missing or blocked items above." >&2
  exit 1
fi
