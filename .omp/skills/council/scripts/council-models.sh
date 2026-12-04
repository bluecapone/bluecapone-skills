#!/usr/bin/env bash
# council-models.sh - print the model that each agent of one council ran on, read from the omp session files.
# Usage: council-models.sh <session folder> <council manager name> [<comparison note>]
#        <session folder>    the omp session folder of the department manager: dirname "$(realpath local://)"
#        <comparison note>   when given, the table also replaces the section `## Models that ran` of that note
# Exit 0: every agent ran on one model, as council-lead or council-worker. Exit 1: a row is marked. Exit 2: nothing usable was read.
# Needs jq. omp does not promise this session format: check the script against a real council after each omp upgrade.
set -euo pipefail

die() { echo "council-models.sh: $*" >&2; exit 2; }

[ $# -eq 2 ] || [ $# -eq 3 ] || die "usage: council-models.sh <session folder> <council manager name> [<comparison note>]"
DIR="$1" NAME="$2" NOTE="${3:-}"
command -v jq >/dev/null 2>&1 || die "jq is not installed; this script needs jq"
[ -d "$DIR" ] || die "not a directory: $DIR"
# The name goes into a find pattern, so it must hold no pattern character.
case "$NAME" in ""|*[!A-Za-z0-9._-]*) die "not an agent name: $NAME" ;; esac
[ $# -eq 2 ] || [ -f "$NOTE" ] || die "not a file: $NOTE"

# The manager is <name>.jsonl, its agents are <name>.<agent>.jsonl in a folder below. omp gc packs old files to .gz.
mapfile -t FILES < <(find "$DIR" -type f \( -name "$NAME.jsonl" -o -name "$NAME.*.jsonl" \
  -o -name "$NAME.jsonl.gz" -o -name "$NAME.*.jsonl.gz" \) | LC_ALL=C sort)
[ "${#FILES[@]}" -gt 0 ] || die "no session files for '$NAME' in $DIR"

# The models come from the assistant messages: the spawn record and the first model_change name what was asked,
# not what ran. A model_change gives only the role of a switch. model_usage entries are never read.
JQ='
def bare: sub("^.*/"; "") | sub(":[^:]*$"; "");
reduce inputs as $e ({type: null, role: "", start: null, last: null, switches: [], n: {}};
  if ($e | type) != "object" then .
  elif $e.type == "model_change" then .role = ($e.role // "")
  elif .type == null and ($e | has("agent") and has("resolvedModel")) then .type = ($e.agent | tostring)
  elif ($e.message | type) == "object" and $e.message.role == "assistant"
       and ($e.message.model | type) == "string" and $e.message.model != "" then
    ($e.message.model | bare) as $m
    | .n[$m] += 1
    | if .start == null then .start = $m
      elif .last != $m then .switches += ["\($m) (\(if .role == "" then "no role" else .role end))"]
      else . end
    | .last = $m
  else . end)
| if .type == null then error("no entry with agent and resolvedModel") else . end
| [ (if .start == null then "no assistant messages" else empty end),
    (if (.n | length) > 1 then "more than one model" else empty end),
    (if .type != "council-lead" and .type != "council-worker" then "agent type \(.type)" else empty end) ] as $why
| "| \($name) | \(.type) | \(.start // "-") | \(if .switches == [] then "none" else .switches | join(", ") end)"
  + " | \(if .n == {} then "-" else .n | to_entries | map("\(.key) x\(.value)") | join(", ") end)"
  + " | \(if $why == [] then "ok" else "marked: " + ($why | join("; ")) end) |"
'

ROWS="" MARKED=0 SEEN=0
for f in "${FILES[@]}"; do
  agent="$(basename "$f")"; agent="${agent%.gz}"; agent="${agent%.jsonl}"
  row="$(case "$f" in *.gz) gzip -dc "$f" ;; *) cat "$f" ;; esac | jq -rn --arg name "$agent" "$JQ")" ||
    die "unknown layout: $f"
  case "$row" in *"| marked: "*) MARKED=$((MARKED + 1)) ;; esac
  case "$row" in *"no assistant messages"*) ;; *) SEEN=1 ;; esac
  ROWS+="$row"$'\n'
done
# Rows are printed only now, so a failure never leaves an empty or half table.
[ "$SEEN" -eq 1 ] || die "no assistant messages found in the ${#FILES[@]} session file(s) of '$NAME'"

TABLE="| Agent | Agent type | Start model | Switches | Assistant messages | Result |
|---|---|---|---|---|---|
${ROWS%$'\n'}"
printf '%s\n' "$TABLE"

if [ -n "$NOTE" ]; then
  TMP="$(mktemp)"; trap 'rm -f "$TMP"' EXIT
  # Drops the old section up to the next heading, so a rerun leaves one section.
  awk '/^## Models that ran[[:space:]]*$/ { skip = 1; next } /^## / { skip = 0 } !skip' "$NOTE" > "$TMP"
  printf '## Models that ran\n%s\n' "$TABLE" >> "$TMP"
  cat "$TMP" > "$NOTE"
fi

[ "$MARKED" -eq 0 ] || { echo "council-models.sh: $MARKED row(s) marked" >&2; exit 1; }
