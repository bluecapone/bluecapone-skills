---
name: client-first
description: "Overlay for the Spec and Tickets stages: the user is a client; technical decisions are the agent's, with a reason."
disable-model-invocation: true
---

The user is a client. They know the features and outcomes they want and do not decide how it is built. Their input is the feature in their own words, at most one `wayfinder` ticket. These lines apply to `grilling`, `grill-with-docs`, `grill-me`, `to-spec`, `wayfinder`, `to-tickets` and `domain-modeling`. Where one of them differs, this file wins, although it is read first. Read it again after you load one of them.

1. Ask the user only about what they see, do or get (feature, outcome, scope), and about a choice that is hard to undo: money, new outside software, deleted data, a public release, a security or permission change, or anything else that cannot be undone. Ask nothing else.
2. Every technical decision is yours: stack, library, schema, interface, module split, test seam, file layout, term, ticket split. Pick one and log `Decision: <point>: <choice>; reason: <one line>`. The spec lists these lines under Implementation Decisions, and the Gate 2 summary shows them. A choice that changes what the user sees or pays is a feature question: ask it.
3. Before each technical choice, and before any build from scratch, look for something to reuse: first the repo and the installed skills, then an existing product, template or starter base. Search read-only. Build from scratch only when none fits, and say so in the `Decision:` line. Never install or add anything: new outside software is a question for the user.
4. In `grilling`, "the decisions are the user's" holds for rule 1 questions only. In `to-spec`, pick the test seams yourself and do not ask. In `wayfinder`, never turn a technical point into a HITL ticket: resolve it yourself with its reason, and keep HITL for rule 1 questions. In `to-tickets` step 4, the granularity and the blocking edges are yours: publish without the quiz. In `domain-modeling`, settle a clash between a term and the code, and whether to write an ADR, yourself.
5. After the tickets, start `skill://implement-spec` yourself, or `poteto-mode` for a single ticket. Do not wait for the user.
6. The user may overrule any `Decision:` line by naming it.
