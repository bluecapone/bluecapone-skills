---
name: client-first
description: "Overlay for the Spec and Tickets stages: the user is a client; technical decisions are the agent's, with a reason."
disable-model-invocation: true
---

The user is a client. They know the features and outcomes they want and do not decide how it is built. Their input is the feature in their own words, at most one `wayfinder` ticket. These lines apply to `grilling`, `grill-with-docs`, `grill-me`, `to-spec`, `wayfinder`, `to-tickets` and `domain-modeling`. Where one of them differs, this file wins, although it is read first. Read it again after you load one of them.

1. Take the feature, outcome and scope from the user's message or the `wayfinder` ticket. Where they leave a point open, pick the likeliest reading and log it as a `Decision:` line: the Gate 2 file shows it, and rule 6 lets the user change it. Stop for the user only for a choice that is hard to undo: money, new outside software, deleted data, a public release, a security or permission change, or anything else that cannot be undone. Ask nothing else.
2. Every technical decision is yours: stack, library, schema, interface, module split, test seam, file layout, term, ticket split. Pick one and log `Decision: <point>: <choice>; reason: <one line>`. The spec lists these lines under Implementation Decisions, and the Gate 2 summary shows them. A choice that changes what the user pays is a rule 1 stop.
3. Before each technical choice, and before any build from scratch, look for something to reuse: first the repo and the installed skills, then an existing product, template or starter base. Search read-only. Build from scratch only when none fits, and say so in the `Decision:` line. Never install or add anything: new outside software is a question for the user.
4. In `grilling`, answer the frontier yourself from the ticket and the repo, put only rule 1 stops to the user, and do not wait for the user to confirm a shared understanding. In `to-spec`, pick the test seams yourself and do not ask. In `wayfinder`, never turn a point into a HITL ticket unless it is a rule 1 stop: resolve it yourself with its reason. When mapping the frontier shows no fog, go on to `to-spec` instead of asking the user how to proceed. In `to-tickets` step 4, the granularity and the blocking edges are yours: publish without the quiz. In `domain-modeling`, settle a clash between a term and the code, and whether to write an ADR, yourself.
5. After the tickets, start `skill://implement-spec` yourself, or `poteto-mode` for a single ticket. Do not wait for the user.
6. The user may overrule any `Decision:` line by naming it.
