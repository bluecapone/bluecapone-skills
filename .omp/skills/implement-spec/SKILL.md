---
name: implement-spec
description: "Implement a spec and its tickets on one integration branch: one poteto-mode implementer per ticket, every frontier ticket at once, then interrogate on the diff."
disable-model-invocation: true
---

Read `skill://pocock-implement-spec` whole first and follow it. Then read `skill://omp-adapter`. The lines below change the Pocock text. Where the two differ, this file wins.

Start every subagent with the omp `task` tool. An implementer is one `tasks[]` item with `isolated: true` and no `agent`. If the tool has no `isolated` field, stop and tell the user to turn on `task.isolation.enabled`.

Start every ticket on the frontier in the same message, as one `task` call with one item per ticket.

In step 4, the implementer does not call `tdd`. Its `task` text is exactly this kickoff, with the placeholders filled in:

```text
Read skill://poteto-mode/worker.md before anything else.
Then read skill://omp-adapter and skill://poteto-mode in full and run poteto-mode on <ticket ref>, as if the operator typed /skill:poteto-mode <ticket ref>. Spec: <spec ref>. Notes: <exploration notes folder, or none>.
Overrides (explicit, per worker.md):
- Confirm your worktree is based on the integration branch <branch>; reset onto it if not.
- Do not open a PR. Merge the integration branch tip into your branch, then report done.
- The bar is the ticket's acceptance criteria plus a passing test suite. A spec-level interrogate follows; add no review round of your own.
```

In step 7, do not call `code-review`. Read `skill://interrogate` and run it on the diff of the integration branch against its base. One fresh implementer fixes every finding, with the same kickoff and "the interrogate findings" in place of the ticket.
