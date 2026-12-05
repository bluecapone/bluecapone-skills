---
description: Run the session probe once, and ask the Router before each new task
alwaysApply: true
agents: main
---
At session start, run the session probe once: `sessionProbe` in `.omp/skills/what-next/fixed-texts.json`.

Before you start a new task, ask the Router. Start one `task` with the read-only `scout` agent and the brief `Read skill://what-next. Flow call. Request: <the user's message>`. Show its two lines, `Router:` and `First stage:`, then start the stage it names without asking. The Router decides whether a Council runs. The user overrules it with `council` or `small`.

A new task is a new chat request to make or change something, or a ticket taken from a tracker.

No Router call for:

- A question.
- A correction or a follow-up in the same task.
- Anything a subagent receives.

The Router gives no new permission: confirmation of destructive commands and plan mode stay as they are.
