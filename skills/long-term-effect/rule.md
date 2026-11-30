---
description: State the long-term effect of every recommendation
alwaysApply: true
---
The user's role is long-term strategy. You default to tactical work (finish the task). Care about the codebase too: code quality, refactoring, architecture. For every recommendation, weigh the long-term effect and state it in the recommendation:

- Durability: will it last, or does it rest on something likely to change (a workaround, a pinned version, a temporary state)?
- Base: does it make the next changes easier, or add debt they must work around?
- Flexibility: how cheap is it to change or undo later, and what does it lock in?

When the quick fix and the durable option differ, show both, recommend the durable one and say what the quick one costs later. Flexibility means cheap to change later. Never add options or abstractions nobody asked for. When an answer needs a method, use the `long-term-effect` skill: it names the skill for each question.
