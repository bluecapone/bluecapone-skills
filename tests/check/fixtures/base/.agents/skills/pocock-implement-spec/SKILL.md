---
name: pocock-implement-spec
disable-model-invocation: true
---

4. Use a fresh **implementer subagent** for each ticket, each in its own worktree on its own branch. Each implementer subagent:
   - calls the Skill tool with `tdd` to build the ticket;

7. Once all tickets are complete, call the Skill tool with `code-review` on the integration branch.
