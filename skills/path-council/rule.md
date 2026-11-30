---
description: Run a path council before starting a new task whose path is open
alwaysApply: true
agents: main
---
Before you start a new task, run a path council: a group of agents that lists the paths, researches each one and compares them. A council runs for a new chat request to make or change something, and for a ticket taken from a tracker whose path is still open (map, grilling, research or prototype ticket).

No council for:

- A question.
- A correction or a follow-up in the same task.
- Anything a subagent receives.
- A ticket that came out of a grilling and names its decision: it is ready to implement.

Only a top-level manager calls a council; a subagent never does. The council advises, you decide, then start the work without asking. The council gives no new permission: confirmation of destructive commands and plan mode stay as they are. Load the `path-council` skill for the steps.
