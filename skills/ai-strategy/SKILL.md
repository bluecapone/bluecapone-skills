---
name: ai-strategy
description: Simao's AI strategy as rules an agent follows: which role (Planner, Orchestrator, Good Worker, Tiny Worker, Gate, Judge) does a job and on which omp model, when a job escalates, how to gate worker output with Jev, when the council meets, and the default stack and reuse-first search. Use when delegating work, picking a model role, deciding escalation, judging worker output, facing a one-way-door decision, picking a stack for a new project, or setting up a machine for the ai-strategy rule.
---

# AI strategy

This skill turns Simao's AI Strategy page into rules an agent follows. The page is the source of truth: https://bluecap.one/ai-strategy/ (source `content/ai-strategy.md` in the bluecap.one repo; a draft until published). When this skill and the page differ, the page wins. When a pick changes, `/retro` updates the page and this skill in the same pass.

The always-on rule is in [rule.md](rule.md). `install.sh` copies it to the user rules of Claude Code and oh-my-pi, so it is in context in every session. Read it now if it is not in context.

`$SKILL_DIR` is the directory that contains this `SKILL.md`.

## Roles

Roles are the durable idea; the model column is who fills the seat today. Role routing is omp only; omp `config.yml` is the source of truth for model picks.

| Role | omp role or agent | Model today | Does | Never |
|---|---|---|---|---|
| Planner | `plan` role (plan mode) | Claude Fable | Writes every plan, medium and huge, including decisions that are hard to undo | Writes production code |
| Orchestrator | the main session (`default` role) | Claude Opus | Sizes the change, hands each job to the cheapest role that should pass, supervises, runs the Gate, calls the council | Does the work itself |
| Good Worker | `good_worker` role | Claude Sonnet | Building and research, the default | Decides anything hard to undo; escalates instead |
| Tiny Worker | `@tiny` / `@smol` | Claude Haiku | Mechanical jobs: commit messages, scouting, summaries | Decides anything hard to undo; escalates instead |
| Gate | `judge` role | TypeSafe `jev-latest` (fallback `@tiny`/`@smol`, which counts as "not checked") | Fast yes/no: does the output prove the job is done? | Writes or fixes anything |
| Council proposers | Opus, Sonnet, and role `panel_fable` | Claude Opus, Claude Sonnet, Claude Fable | Each writes one proposal alone | See the council rules |
| Council judge | `omp -p` CLI call, no role | GPT (`openai-codex/gpt-6.1-sol:high`, Simao's ChatGPT plan) | Blind pick between proposals, or calls a fork | Proposes, writes or fixes anything |

Roles get a different model only where the job differs in kind. Everything else is the same model family with more or less thinking time. Use the roles already in omp config; never add a role for one job.

## Size the change

Size first, before any process starts:

- Small: one shot. No questions, no plan.
- Medium: one grilling round. Each question carries a recommended answer; Simao picks, agents build. The Planner writes the plan.
- Huge: a wayfinder, worked ticket by ticket. The Planner writes the plan.

Running the huge process on a small change is the main source of AI overhead.

## Delegation and escalation

- Start every job at the cheapest tier that should pass: Haiku for mechanical work, Sonnet by default, Opus when the job needs it.
- Give each job an acceptance line: the proof that shows it is done (a test run, a screenshot, a command output).
- A failed check is exactly two things: the Gate says no (below), or a test goes red. An agent saying "I'm not sure" is not a failed check. omp question rules are reminders and never count.
- After 2 failed checks at the same tier, move the job up one tier: Haiku, then Sonnet, then Opus, then Fable.
- The escalated job runs as a worker on the stronger model. The Planner and Orchestrator seats stay hands-off: escalation never makes the Orchestrator do the work.
- Workers never decide anything hard to undo; they escalate.

## The Gate

The Orchestrator runs one Gate check on every worker result, through eval `judge_batch` (read `help://eval/judge` for the signature). Procedure:

1. State per job: the acceptance line and the worker's proof (output, test result, path to the screenshot).
2. One `bool` question: "does the output show proof the acceptance line was met?"
3. Run the batch, then read `b.status()["model"]`. Judge calls fall back to `@tiny`/`@smol` when Jev is down.
4. If the model is not `typesafe/jev-*`, every result of the batch is "not checked": neither pass nor fail. The Orchestrator proves the job by running the work itself (tests, run, screenshot). Haiku answers never count.
5. If the model is Jev, a yes-probability below 0.7 is a failed check; 0.7 or above passes. An item that errored is "not checked".
6. Only Gate failures and red tests count toward the "2 failed checks" rule.
7. Log the Jev version from `status()["model"]` in the council trial log, because `jev-latest` can move.

```python
# Tested in omp eval: a clear proof scored 0.96, a bare claim 0.11.
states = {
    "job-1": {"acceptance": "ruff check exits 0", "proof": "<worker output>"},
}
questions = {
    "proof": {
        "type": "bool",
        "instructions": "Does the output show proof the acceptance line was met?",
    },
}
b = judge_batch(states, questions, intent="Gate")
verdict = {}
while (items := await b.drain(120)):
    for key, item in items:
        verdict[key] = item.answers["proof"]["bool"] if item.ok else None
jev = (b.status().get("model") or "").startswith("typesafe/jev-")
for key in states:
    p = verdict.get(key)
    if not jev or p is None:
        print(key, "not checked")  # prove it by running the work
    else:
        print(key, "pass" if p >= 0.7 else "FAIL", p)
```

## The Council

Most decisions are two-way doors: if wrong, they get fixed next week. Those go ahead with no council.

A one-way door is a decision that is hard to undo. Only the Orchestrator calls the council, or Simao by hand, and never for routine details.

1. The Orchestrator states in one line what cannot be undone.
2. Three proposers write alone, without seeing each other: Opus, Sonnet and `panel_fable`.
3. Before the verdict is visible, the Orchestrator logs its own pick among the three, with one line of reasoning. This is the trial log.
4. GPT judges blind, without knowing who wrote what, and either picks one proposal or calls a fork and states the strongest dissent. The judge never comes from the same vendor as any proposer in the meeting, so it never falls back to Claude. The Orchestrator runs it as one CLI call, not a task spawn (no role grants GPT, and none is added): `omp -p --no-session --no-tools --no-skills --no-rules --no-context-files --model openai-codex/gpt-6.1-sol:high "<brief and anonymized proposals>"`. If GPT is down or out of quota, the decision goes to Simao.
5. A clear pick goes ahead. A fork goes to Simao as numbered grilling questions, each with a recommended answer. If the proposals share nothing, the brief was badly framed: reword it once, and if the council still splits, ask Simao. No voting.
6. Cap: 3 proposers, 1 judge and at most 1 reframe, so at most 8 agent runs per meeting.

Trial: each meeting logs one line: did the judge pick differently from the Orchestrator, was it a fork, and the Jev version. After 10 meetings `/retro` reads the log. If the judge almost always agrees with the Orchestrator, drop the council: one-way doors then get one GPT review of the Orchestrator's plan, plus proof.

Doubt on a reversible decision: no council. One fresh-context reviewer pokes holes for up to 3 rounds (Osmani's doubt loop). If doubt remains, go ahead anyway and log the doubt for `/retro`. This never escalates to the council.

## Stack and reuse

Reuse before build. Every medium or huge change starts with a search for what already exists: open-source projects, libraries, managed services and existing skills. Report one of three results: one solution fits, several combine into the goal, or one serves as a base. That result is the first option in the grilling round, and only the gap gets built. Small changes skip the search. Reuse means components and products; the "no dependency for a few lines" rule still holds for small helpers.

Reuse beats the stack: a mature, maintained solution wins even if it uses another language or database. The defaults below only break ties between otherwise equal options.

Defaults for new projects. An existing project keeps its stack. Leaving a default needs a one-line reason in the plan.

| Area | Default | When |
|---|---|---|
| Language | TypeScript | Web, frontend and backend |
| Language | Go | Services, CLIs, infra tools |
| Language | Rust | Performance or memory safety is critical |
| Language | Python | Data, AI/ML, scripts |
| Database | PostgreSQL | Most projects; any other database needs a reason |
| Database | SQLite | Local or single-user tools (no server to run) |
| Cloud | Serverless: managed, pay-per-use, scales to zero | Database (serverless Postgres) and storage (object storage). Not when the load is steady and always on and a fixed server costs less. No vendor is named. |
| Architecture | Modular monolith | One deployable unit; module boundaries enforced by tooling (import rules, package visibility, a lint check), not by convention. Split a module out only when it must deploy, scale or run in an isolated process on its own. |

## Related skills

- `what-skill`: which coding skill from the five dev packs fits a task. Use it once the role and size are settled and you need a method.
- `long-term-effect`: the long-term effect of a recommendation. This skill decides who does the work; that one says how to weigh a recommendation.
- `hybrid-dev-skills`: `/implement-spec`, the Pocock plus pstack build flow. Use it to build a spec's tickets, with the roles above filling the seats.

They stay separate skills. `install.sh` reports whether `what-skill`, `long-term-effect` and `implement-spec` (from `hybrid-dev-skills`) are installed, and never installs them.

## Install

Check first. The check changes nothing, so an agent may run it:

```bash
bash "$SKILL_DIR/scripts/install.sh" --check
```

It prints this skill and each rule copy as `installed`, `missing` or `blocked`, and the related skills as `related`. It exits 1 when this skill or a rule copy is missing, outdated or blocked. When it exits 0, stop: there is nothing to install.

When something is missing, the user runs the install:

```bash
bash "$SKILL_DIR/scripts/install.sh"
```

It needs only `bash`. The script:

1. Runs the same check, and stops when nothing is missing.
2. Copies this skill, from the directory the script runs in, to `~/.claude/skills/ai-strategy`, when that copy is absent or different.
3. Copies `rule.md` to `~/.claude/rules/ai-strategy.md` and `~/.omp/agent/rules/ai-strategy.md`, for each harness that is installed.
4. Skips any target that is a link or read-only, and prints that the rule belongs in the dotfiles repo instead.
5. Checks again, and exits 1 if anything is still missing or blocked.

To update this skill, pull the `bluecapone-skills` clone and run the `install.sh` of that clone. Running the installed copy cannot update itself.

## Known gaps

- The rule is one file for two harnesses. oh-my-pi reads `alwaysApply`; Claude Code loads every file in `~/.claude/rules` and ignores that key.
- On machines where `~/.claude/rules` or `~/.omp/agent/rules` are nix-managed links, the rule must be added to the dotfiles repo (`rules/ai-strategy.md`, a copy of `rule.md`). `install.sh` reports those targets as `blocked` and never writes through the link.
- This skill names roles but does not set them. The `plan`, `good_worker`, `panel_fable` and `judge` roles are omp config in the dotfiles repo. Gemini doesn't run in omp, so no role uses it.
- The three proposers are all Claude, so the council's spread comes from three model sizes, not three vendors. The blind GPT judge is the outside view. It runs on Simao's ChatGPT plan: `gpt-6.2-sol` returned `usage_limit_reached` on 2026-12-26 while `gpt-6.1-sol` answered, and omp doesn't fall back when Codex hits a usage limit.
- The OpenRouter Jev models (`~typesafe/jev-latest`) do not work as the omp `judge` role (no key path for judge calls), so there is no second Jev route. When TypeSafe is down, every Gate result is "not checked".
- The Gate runs in omp only. Claude Code has no Jev hook, so there the Orchestrator proves each job by running the work.
