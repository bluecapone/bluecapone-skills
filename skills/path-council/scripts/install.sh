#!/usr/bin/env bash
# install.sh - install the path-council skill, rule and omp agent in one department repo, at project scope.
# Usage: install.sh <repo> [--vault <path>]   check; copy the skill, the rule and the agent; add the AGENTS.md section when missing; check again
#        install.sh <repo> --check            report what is installed and what is missing; change nothing
#        install.sh . [--check]               in the repo that holds this package: no skill copy, only the rule, the agent and the section
#        install.sh <repo> --refresh          update <repo> from the skills clone named on its `Source:` line; a department runs this before each council
# Bash and coreutils only: no npm, no network. Refresh also uses git and tar, and works without network. Safe to run again. Commit the result in <repo>.
set -euo pipefail

# The source is the package this script is in: running a newer clone updates the copy in <repo>.
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

usage() { echo "usage: install.sh <repo> [--check] [--refresh] [--vault <path>]" >&2; exit 2; }

REPO="" CHECK=0 REFRESH=0 VAULT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --check) CHECK=1 ;;
    --refresh) REFRESH=1 ;;
    --vault) [ $# -ge 2 ] || usage; VAULT="$2"; shift ;;
    -*) usage ;;
    *) [ -z "$REPO" ] || usage; REPO="$1" ;;
  esac
  shift
done
[ -n "$REPO" ] || usage
[ -d "$REPO" ] || { echo "install.sh: not a directory: $REPO" >&2; exit 1; }
REPO="$(cd "$REPO" && pwd)"

# Refresh: the department pulls the approved version itself. Nothing to refresh from is not an error.
if [ "$REFRESH" -eq 1 ]; then
  SRC=""
  while IFS= read -r line; do
    case "$line" in "Source: "*) SRC="${line#Source: }"; break ;; esac
  done < "$REPO/AGENTS.md" 2>/dev/null || true
  [ -n "$SRC" ] || { echo "refresh skipped: no 'Source:' line in $REPO/AGENTS.md"; exit 0; }
  case "$SRC" in /*) ;; *) SRC="$REPO/$SRC" ;; esac
  [ "$(cd "$SRC" 2>/dev/null && pwd -P)" != "$(cd "$REPO" && pwd -P)" ] || { echo "refresh skipped: $REPO holds the source"; exit 0; }
  # The approved version is the tracked files at the default branch of the clone's remote. The checkout of the clone is
  # never read or changed, so a work branch, local edits and ignored files there cannot reach a department.
  # Without network the fetch fails and the last fetched version is used.
  timeout 20 git -C "$SRC" fetch -q origin >/dev/null 2>&1 || true
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  git -C "$SRC" archive origin/HEAD skills/path-council 2>/dev/null | tar -x -C "$TMP" 2>/dev/null ||
    { echo "refresh skipped: no approved version of the skill in $SRC"; exit 0; }
  bash "$TMP/skills/path-council/scripts/install.sh" "$REPO"
  exit
fi

# Own-repo mode: <repo> holds this package, so there is nothing to copy. OWN is the package path inside <repo>, empty otherwise.
# Physical paths, so a git worktree, a symlink and a relative <repo> compare right.
OWN="$(cd "$SKILL_DIR" && pwd -P)"
OWN="${OWN#"$(cd "$REPO" && pwd -P)/"}"
case "$OWN" in /*) OWN="" ;; esac

SELF="$REPO/.claude/skills/path-council"
RULES=("$REPO/.claude/rules/path-council.md" "$REPO/.agents/rules/path-council.md")
AGENT_DIR="$REPO/.omp/agents"
AGENT_NAMES=(council-worker.md council-lead.md)
AGENTS="$REPO/AGENTS.md"

self_current() {
  diff -rq "$SKILL_DIR" "$SELF" >/dev/null 2>&1
}

# Replaces the old copy, so a file removed from the skill is removed from the repo too.
write_self() {
  self_current && return
  rm -rf "$SELF"
  mkdir -p "$SELF"
  cp -R "$SKILL_DIR/." "$SELF/"
  echo "skill: $SELF"
}

# The skill loads on demand; the rule must be in context in every session.
write_rules() {
  local rule
  for rule in "${RULES[@]}"; do
    mkdir -p "$(dirname "$rule")"
    cp -f "$SKILL_DIR/rule.md" "$rule"
    echo "rule: $rule"
  done
}

# omp starts the council agents by these names. council-worker sets the model role of the scout and the path workers.
# council-lead keeps the council manager and the judge off the prewalk hand-off of the generic task agent.
# omp reads project agents from .omp/agents only.
write_agent() {
  local name
  mkdir -p "$AGENT_DIR"
  for name in "${AGENT_NAMES[@]}"; do
    cp -f "$SKILL_DIR/$name" "$AGENT_DIR/$name"
    echo "agent: $AGENT_DIR/$name"
  done
}

has_section() {
  grep -qxF '## Path council' "$AGENTS" 2>/dev/null
}

# The department owns the section once it exists: it is never rewritten.
write_section() {
  if has_section; then
    [ -z "$VAULT" ] || echo "note: $AGENTS already has the section; --vault changes nothing"
    return
  fi
  {
    [ ! -s "$AGENTS" ] || echo
    printf '## Path council\n\nEvery new task runs a council first. See `%s/SKILL.md`.\n\nVault: %s\nSource: %s\nExtra criteria: none\n' \
      "${OWN:-.claude/skills/path-council}" "${VAULT:-set the path of the vault here}" \
      "$([ -n "$OWN" ] && echo . || git -C "$SKILL_DIR" rev-parse --show-toplevel 2>/dev/null || (cd "$SKILL_DIR/../.." && pwd))"
  } >> "$AGENTS"
  echo "section: $AGENTS"
}

# Prints the state of the skill copy, each rule copy, each agent copy and the AGENTS.md section. Returns 1 when one is missing or outdated.
check() {
  local bad=0 rule name
  if [ -n "$OWN" ]; then echo "installed: $SKILL_DIR (source repo, no copy)"
  elif self_current; then echo "installed: $SELF"; else echo "missing:   $SELF (absent or outdated)"; bad=1; fi
  for rule in "${RULES[@]}"; do
    if cmp -s "$SKILL_DIR/rule.md" "$rule" 2>/dev/null; then
      echo "installed: $rule"
    else
      echo "missing:   $rule (absent or outdated)"; bad=1
    fi
  done
  for name in "${AGENT_NAMES[@]}"; do
    if cmp -s "$SKILL_DIR/$name" "$AGENT_DIR/$name" 2>/dev/null; then echo "installed: $AGENT_DIR/$name"; else echo "missing:   $AGENT_DIR/$name (absent or outdated)"; bad=1; fi
  done
  if has_section; then echo "installed: $AGENTS section 'Path council'"; else echo "missing:   $AGENTS section 'Path council'"; bad=1; fi
  return $bad
}

# Links <vault>/areas/<area>/ADR to <repo>/docs/adr, so the council reads the ADRs from the vault without a second copy.
# The area is the folder in <vault>/areas named like the repo, any case. Each machine makes its own link; the vault's git ignores it.
link_adr() {
  local vault area link
  [ -f "$AGENTS" ] || return 0   # no AGENTS.md yet: sed would fail and stop the script
  vault="$(sed -n 's/^Vault: //p' "$AGENTS" 2>/dev/null | head -n 1)"
  case "$vault" in ""|/*) ;; *) vault="$REPO/$vault" ;; esac
  [ -n "$vault" ] && [ -d "$vault/areas" ] && [ -d "$REPO/docs/adr" ] || return 0
  area="$(find "$vault/areas" -mindepth 1 -maxdepth 1 -type d -iname "$(basename "$REPO")" | head -n 1)"
  [ -n "$area" ] || { echo "note: no area in $vault/areas for $(basename "$REPO"); ADR link skipped"; return 0; }
  link="$area/ADR"
  if [ "$CHECK" -eq 1 ]; then
    [ "$(readlink "$link" 2>/dev/null)" = "$REPO/docs/adr" ] && echo "installed: $link" || echo "note: $link not linked"
    return 0
  fi
  [ -L "$link" ] || [ ! -e "$link" ] || { echo "note: $link exists and is not a link; left alone"; return 0; }
  ln -sfn "$REPO/docs/adr" "$link"
  grep -qxF 'areas/*/ADR' "$vault/.gitignore" 2>/dev/null || echo 'areas/*/ADR' >> "$vault/.gitignore"
  echo "linked: $link -> $REPO/docs/adr"
}

link_adr
if check; then
  echo "OK. Nothing to install."
  exit 0
fi
[ "$CHECK" -eq 0 ] || exit 1

[ -n "$OWN" ] || write_self
write_rules
write_agent
write_section
link_adr
echo "After install:"
check
echo "OK. Commit the new files in $REPO."
