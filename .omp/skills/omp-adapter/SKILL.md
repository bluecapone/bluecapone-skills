---
name: omp-adapter
description: "Maps the Cursor names in the pinned pstack skills to omp. Read it once per session before you follow a pstack skill."
disable-model-invocation: true
---

# pstack under omp

The pinned pstack skills use Cursor names. Read this file once per session, then map each Cursor name with the tables below. Never edit a pstack file. If a Cursor field has no row, drop it and say so. Never pass a field that the tool schema rejects.

A pstack line that starts "In Claude Code, read the Claude Code adapter" does not apply under omp. Skip it.

## Tools

| Cursor | omp |
| --- | --- |
| `Task` | The `task` tool. Subagents that a skill starts "in one message" are the `tasks[]` items of one `task` call. |
| `AskQuestion` | `ask`. A subagent has no `ask`, so it chooses and says what it chose. |
| The todo list, the todolist tool | `todo`. A subagent has no `todo`, so it keeps the list in its reply. |

Wait for every child before you report. Results arrive on their own. When nothing else is left to do, call `wait` until every child that you started has settled.

## Subagent fields

| Cursor | omp |
| --- | --- |
| `subagent_type` | `agent` on the `tasks[]` item. |
| `generalPurpose` | Omit `agent`. |
| `poteto-agent`, `comment-sicko` | The same names. Their files are in `.omp/agents/`. |
| `run_in_background` | Drop. |
| `readonly` | Drop, and write "change no file" in the brief. |
| `environment: "cloud"`, `environment: "local"`, `cloud_base_branch` | Drop. Name the branch or commit in the brief. |
| `resume` | Start a new agent and put the earlier result in its brief. |
| `model`, a Cursor model slug such as `claude-opus-5-5-xhigh-fast`, `pstack-models.mdc` | Drop. Never pass `model`. A role gets its model from its agent file. Skip a step that picks a model by vendor or by level, and say so. |

## Depth limit of 2

omp allows two levels of subagents below the session. An agent at the second level has no `task` tool. An agent with no `task` tool does the delegate, swarm, arena and interrogate work itself, inline, and says so.

## Skills and paths

| Cursor | omp |
| --- | --- |
| `../<name>/SKILL.md`, "the **name** skill", `/name`, the Skill tool | Read `skill://<name>` and follow it. |
| A file inside a skill, such as `playbooks/<title>.md` or `worker.md` | `skill://<name>/<path>`, such as `skill://poteto-mode/worker.md`. |
| A principle skill | Its full name, such as `skill://principle-laziness-protocol`. |
| The absolute path of a skill file in a brief | The `skill://` address. |
| `~/.cursor/projects/<slug>/agent-transcripts/` | The omp session folder, `~/.omp/agent/sessions/<encoded-cwd>/`, with one `.jsonl` file per session. Read a subagent of this session with `history://<id>`. |

The pstack skills are hidden from your skill list. A name that `skill://` resolves is installed. When a name does not resolve, do not look for it. Use the row of the stage table in `skill://what-next`.

## Cursor-only features

omp has none of the features below. When a step needs one, put one line in your reply, `Skipped under omp: <step>. <reason>.`, then go on to the next step. Do not stop, ask, or retry.

- Cursor Automations and their routines.
- Bugbot.
- The `/loop` command.
- Cursor cloud agents. The cloud part of `swarm` is not available, so its workers run as local `task` items.
- The `cursor-team-kit` commands `/deslop`, `control-ui` and `control-cli`.
- A step that needs the format of a Cursor `agent-transcripts` file.

Never run `setup-pstack`.
