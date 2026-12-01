# What do the Pocock and pstack packs offer, and where do they overlap?

## Answer

- Pocock (`mattpocock/skills`, plugin 1.3.2, commit `fe3b143`) has 40 skills; pstack (`cursor/plugins`, plugin 0.15.50, commit `43fc4fd`) has 59 skills (35 workflow skills and 24 `principle-*` rules), 22 playbooks inside `poteto-mode`, and 3 Cursor automation skills (benny).
- Pocock covers ideas, spec, tickets, build and review. pstack covers build and review, has three small ideas skills, and has no spec or ticket skill; its README says this is on purpose.
- Every stage has a skill in at least one pack. Only Pocock fills spec (`to-spec`) and tickets (`to-tickets`, `triage`).
- Same job in both packs: `tdd`, `teach`, code review (`code-review` and `interrogate`), design (`codebase-design` and `architect`), debugging, prototype, parallel build (`implement-spec` and `swarm`/`arena`), session handoff, learning from a session, router, and setup. The pairs differ in scope and method; the table in Findings says how.
- Pocock skills call each other through "the Skill tool" and need `setup-matt-pocock-skills` for the tracker. Two Pocock skills work only in Claude Code (`claude-handoff`, `git-guardrails-claude-code`).
- pstack is written for Cursor: per-role models on the `Task` tool, `subagent_type`, cloud agents, Automations, Bugbot, agent transcripts. It ships an adapter for Claude Code only. It has no adapter for omp or pi.
- Neither pack has a skill for security review, CI/CD, launch, observability, accessibility, API design, or deprecation. `addyosmani/agent-skills` (commit `e997ac5`) has one skill for each of these.
- The lead holds. `hybrid-dev-setup` cannot install without the `claude` CLI, and `implement-spec` of this repo starts subagents with Claude Code option names. Neither runs under omp or pi as written.

## Findings

### Sources and versions

All sources were read on 2026-12-01.

| ID | Source | Version read |
|---|---|---|
| P | https://github.com/mattpocock/skills/tree/fe3b143d813e0d9f0b22531e4e4c5f239745d643 | commit `fe3b143` of 2026-11-30; `package.json` and `.claude-plugin/plugin.json` say version 1.3.2 |
| C | https://github.com/cursor/plugins/tree/43fc4fd50d73f4f32cca95cf8563a4c7b24b80c9 | commit `43fc4fd` of 2026-11-30; `pstack/.cursor-plugin/plugin.json` says version 0.15.50 |
| O | https://github.com/addyosmani/agent-skills/tree/e997ac5b9a74eab332d5e9793bb38a38c8cfdd74 | commit `e997ac5` of 2026-11-23; `.claude-plugin/plugin.json` says version 0.6.18 |
| R | this repo, `bluecapone/bluecapone-skills` | commit `d139d84` |
| OMP | omp 19.1.0, its bundled docs `skills.md` and `task-agent-discovery.md`, and the parameter schema of its `task` tool | `omp --version` printed `omp/19.1.0` |
| PI | https://github.com/badlogic/pi-mono, `packages/coding-agent/README.md` and `packages/coding-agent/docs/skills.md` | `main` at commit `7fd3945` |

A row in the skill tables below comes from the `SKILL.md` of that skill at the commit above. Pocock paths are `skills/<bucket>/<name>/SKILL.md`. pstack paths are `pstack/skills/<name>/SKILL.md`. The stage of each skill is my reading of what the skill does; the packs do not use these six stage names.

### Pocock: 40 skills (source P)

Counts by folder: `engineering` 20, `productivity` 7, `in-progress` 9, `misc` 4. `skills/deprecated/` holds only a README that says the bucket is empty. The plugin manifest `.claude-plugin/plugin.json` lists 27 skills: the `engineering` and `productivity` folders. The 13 skills in `in-progress` and `misc` are not in the plugin.

"User" in the Call column means the frontmatter has `disable-model-invocation: true`, so only the user starts the skill. "Model" means the model may also start it.

| Skill | Folder | Call | Stage | Purpose | Depends on |
|---|---|---|---|---|---|
| ask-matt | engineering | User | other | Routes a question to the right skill or flow of the pack | Names harness commands `/clear` and `/compact` |
| grill-with-docs | engineering | User | ideas | Runs `grilling` and `domain-modeling` together | Skill tool; `grilling`, `domain-modeling` |
| domain-modeling | engineering | Model | ideas | Keeps a `GLOSSARY.md` and decision records under `docs/adr` | none |
| prototype | engineering | Model | ideas | Builds throwaway code or UI variants to answer a question | none |
| research | engineering | Model | ideas | A background agent reads primary sources and writes one cited file | Background subagent |
| wayfinder | engineering | User | ideas | Plans work larger than one session as a map issue with decision tickets | Setup (tracker); `grilling`, `domain-modeling`, `research`, `prototype` |
| to-spec | engineering | User | spec | Turns the conversation into a spec and publishes it to the tracker | Setup (tracker, labels) |
| to-tickets | engineering | User | tickets | Splits a spec into vertical-slice tickets with blocking links | Setup (tracker) |
| triage | engineering | User | tickets | Moves incoming issues through a label state machine | Setup (labels); `grilling`, `domain-modeling` |
| implement | engineering | User | build | Builds one ticket, then reviews and commits | Skill tool; `tdd`, `code-review` |
| implement-spec | engineering | User | build | Builds a whole spec: one implementer subagent per ready ticket, each in its own worktree, then a merger subagent | Setup; background subagents with worktrees; `code-review` |
| tdd | engineering | Model | build | Red-green loop at seams agreed with the user | `codebase-design` |
| diagnosing-bugs | engineering | Model | build | Six-phase debugging that builds a feedback loop first | none |
| codebase-design | engineering | Model | build | Vocabulary and method for deep modules and seams | Parallel sub-agents for "design it twice" |
| improve-codebase-architecture | engineering | User | review | Scans the codebase and writes an HTML report of candidates | Sub-agents; `codebase-design`, `grilling`, `domain-modeling` |
| code-review | engineering | Model | review | Two parallel reviewers: one for standards, one for the spec | Sub-agents; tracker for the spec |
| pr | engineering | Model | review | Writes the pull request body: summary, evidence, merge danger | none |
| retro | engineering | User | other | Improves the agent environment after a session | `writing-for-agents` |
| setup-matt-pocock-skills | engineering | User | other | Writes `docs/agents/` config (tracker, triage labels, domain docs) and a block in `CLAUDE.md` or `AGENTS.md` | `gh` or `glab` for a remote tracker |
| wizard | engineering | Model | other | Writes a shell wizard for steps only a human can do | none |
| grill-me | productivity | User | ideas | Runs `grilling` without a repo | Skill tool; `grilling` |
| grilling | productivity | Model | ideas | Interviews the user along a decision tree, with a recommended answer for each question | Sub-agent for facts |
| handoff | productivity | User | other | Writes a handoff document for the next session | none |
| teach | productivity | User | other | Teaches a topic over several sessions in a workspace | none |
| to-questionnaire | productivity | User | ideas | Writes a questionnaire for a third person | none |
| wait-what | productivity | User | other | Explains the last answer again in plain words | none |
| writing-for-agents | productivity | Model | other | Reference for writing skills and `AGENTS.md` | none |
| chief-of-staff | in-progress | User | other | Delegates work to background subagents and keeps a dated wiki | Background subagents; `retro`, `to-spec`, `to-tickets`, `implement-spec` |
| claude-handoff | in-progress | User | other | Hands work to a background Claude Code session | `claude --bg` and `claude agents`: Claude Code only |
| loop-me | in-progress | User | ideas | Captures a repeated workflow as a spec file | none |
| perfect-docs | in-progress | Model | other | Target shape for a documentation site | none |
| setup-ts-deep-modules | in-progress | User | build | Sets up module boundary checks with dependency-cruiser | TypeScript only |
| software-factory | in-progress | User | other | Vocabulary for an agent factory | none |
| writing-beats | in-progress | User | other | Article writing: beats | none |
| writing-fragments | in-progress | User | other | Article writing: fragments | none |
| writing-shape | in-progress | User | other | Article writing: shape | none |
| git-guardrails-claude-code | misc | Model | other | Blocks dangerous git commands with a `PreToolUse` hook in `.claude/settings.json` | Claude Code hooks: Claude Code only |
| migrate-to-shoehorn | misc | Model | build | Migrates TypeScript tests to shoehorn | TypeScript only |
| scaffold-exercises | misc | Model | other | Scaffolds exercises for the author's course repo | That course repo only |
| setup-pre-commit | misc | Model | build | Sets up Husky, lint-staged and Prettier | npm |

Install, from `README.md` at P: a Claude Code plugin (`claude plugin install mattpocock-skills@claude-plugins-official`), sections for Codex, GitHub Copilot and Gemini CLI, and `npx skills@latest add mattpocock/skills -a <agent>`, where the comment names `pi` as one of the agents.

### pstack: 59 skills, 22 playbooks, 3 automation skills (source C)

All 35 workflow skills except `setup-pstack` have `disable-model-invocation: true`. All 24 `principle-*` skills have it too. `poteto-mode` is the entry point: it matches the task to one of 22 playbooks in `pstack/skills/poteto-mode/playbooks/` and cites the principles. The playbooks are files of that one skill, not skills.

| Skill | Stage | Purpose | Depends on |
|---|---|---|---|
| poteto-mode | other | Entry point: picks a playbook and runs the task under the principles | `subagent_type: "poteto-agent"`; `Task` with a model for each role; rule file `pstack-models.mdc`; `/deslop`, `control-ui`, `control-cli` from the `cursor-team-kit` plugin |
| poteto-help | other | Routes a question to a pstack skill | none |
| setup-pstack | other | Writes the user-scope Cursor rule `pstack-models.mdc`: which model runs each role | Cursor `Task` model list; `AskQuestion` |
| in-your-own-words | ideas | Restates the user's goal before work starts | none |
| sharpen | ideas | Rewrites a prompt so that it is deeper, not longer | none |
| reframe | ideas | Restates a problem in expert terms and names nearby fields | none |
| how | other | A read-only subagent explains how a part of the code works | `Task` subagent |
| why | other | Finds the reason for code in commits and pull requests | git, `gh` |
| teach | other | Explains code in plain words | `how`, `why` |
| recall | other | Rebuilds context from earlier sessions | Cursor agent transcripts; parallel subagents |
| ketchup | other | Summary of what happened since the user's last message | none |
| ketchup-video | other | The same summary as a subtitled video | none |
| bro | other | Says the last answer again in plain words | none |
| architect | build | Sketches two shapes of types and signatures before code | `arena` for large designs |
| arena | build | Several candidates on different models, each in a worktree; a judge from another vendor picks and grafts | `Task` model parameter; models from several vendors; `pstack-models.mdc` |
| swarm | build | Many parallel workers on cloud agents, one combined report | `environment: "cloud"` (Cursor cloud agents) |
| figure-it-out | build | Designs a workflow that can be audited when no playbook fits | `architect`, `arena`, `show-me-your-work` |
| tdd | build | For a bug fix: a failing regression test first, only when a test is cheap | none |
| typescript-best-practices | build | TypeScript rules, applied by path globs | none |
| create-verification-skill | build | Writes a project skill that checks the running app | Writes under `.cursor/skills` |
| maintain-verification-skill | review | Keeps that project skill in line with the app | Parallel read-only subagents |
| interrogate | review | Reviewers on several models attack a change; a finding stays only when a run proves it | `arena`; several models |
| blast-radius | review | Finds what a change breaks outside the diff and proves the one safety fact by a run | `arena` for a large change |
| no-comments | review | Removes comments that the code makes needless | `subagent_type: "comment-sicko"` |
| benchmark-checklist | review | Seven questions to test a performance number | none |
| unslop | review | Removes signs of machine-written prose | none |
| create-formal-verification-skill | review | Writes a project skill for formal verification (TLA+ by default) | TLC and Java |
| maintain-formal-verification-skill | review | Keeps the formal model in line with the code | the skill above |
| statechart | review | Draws a state chart from a TLA+ or Lean 4 model | Node 22.18 or later, Bun, or Deno |
| technical-writing | other | Rules for documents | `unslop` |
| show-me-your-work | other | Keeps a decision log and audits it against the transcript | Cursor agent transcripts; reviewer from another vendor |
| reflect | other | Reads the session and proposes edits to skills | Writes under `.cursor/skills` |
| correct | other | Makes a repeated mistake impossible by structure, types, lint or tests | none |
| automate-me | other | Builds a personal mode skill from the user's transcripts | Cursor agent transcripts; Cursor built-in `create-skill` |
| make-bot-ui | other | A page whose buttons wake a bot through a Cursor Automations webhook | Cursor Automations: Cursor only |

The 24 principles (stage: other). Each is a rule that `poteto-mode` cites. The purpose is the condition from the frontmatter description.

| Principle | Apply when |
|---|---|
| attack-the-premise | Two or more fixes with the same premise have failed |
| boundary-discipline | Wiring validation, error handling or adapters: guard at the system boundary |
| build-the-lever | Any non-trivial work: build the tool that does it or proves it |
| encode-lessons-in-structure | The same instruction is written a second time |
| exhaust-the-design-space | A design decision has no precedent: build 2 or 3 prototypes |
| experience-first | A product or scope tradeoff comes up |
| explain-the-number | Before measuring or trusting a measured number |
| fix-root-causes | Debugging: fix where the system first went wrong |
| foundational-thinking | Before logic: choose core types and data structures |
| guard-the-context-window | Context fills up: send bulk to subagents |
| laziness-protocol | Refactoring: prefer deletion and the smallest change |
| make-operations-idempotent | Commands and loops that run amid crashes and retries |
| migrate-callers-then-delete-legacy-apis | A new internal API has old callers |
| minimize-reader-load | Code is hard to trace |
| model-the-domain | Stateful logic, or code that branches a lot |
| never-block-on-the-human | Tempted to ask about reversible work |
| outcome-oriented-execution | Planned rewrites with phase boundaries |
| prove-it-works | A task is complete: check the real artifact |
| redesign-from-first-principles | A new requirement enters an existing design |
| separate-before-serializing-shared-state | Concurrent actors may write the same state |
| sequence-verifiable-units | Multi-step work and stacks of commits |
| subtract-before-you-add | Before an addition or rewrite: remove dead code first |
| test-behavior-not-implementation | Writing or changing a test |
| type-system-discipline | Designing types or signatures |

The 22 playbooks of `poteto-mode`: investigation, bug fix, perf issue, hillclimb, runtime forensics, trace forensics, feature, refactoring, prototype, visual parity, authoring a skill, eval, babysit, shipping, autonomous run, autopilot-full, autopilot-stack, session pickup, pause safely, multi-phase plan, worktree cleanup, opening a PR.

Benny, `pstack/automations/benny/skills/`: 3 skills for Cursor Automations with Slack. They are not slash skills of the plugin.

| Skill | Stage | Purpose |
|---|---|---|
| setup-benny | other | Copies the automation pack into a repo and enables it |
| triage-issue-reports | tickets | Gives one verdict for a reported issue and creates or links a tracker item |
| reproduce-and-fix-issues | build | Reproduces a bug twice, makes a bounded fix, opens a draft PR; uses `why`, `tdd`, `unslop` |

Install, from `pstack/README.md` at C: `/add-plugin pstack` in Cursor; in Claude Code `/plugin marketplace add cursor/plugins`, then `/plugin install pstack@cursor-plugins`, which installs a generated copy from `harness/pstack/`.

No planning by design: `pstack/README.md` at C has the section "why are there no planning skills?", and `pstack/skills/poteto-help/SKILL.md` at C says "pstack has no planning skill. Cursor's Plan Mode works alongside it".

### Where two skills do the same job

| Job | Pocock | pstack | Difference |
|---|---|---|---|
| Test first | `tdd` | `tdd` | Pocock: red-green for any behavior, at seams agreed with the user. pstack: only a regression test for a bug fix, and only when a test is cheap |
| Teach | `teach` | `teach` | Pocock: teaches any topic over several sessions. pstack: explains this codebase once with `how` and `why` |
| Review a change | `code-review` | `interrogate`, `blast-radius`, `no-comments` | Pocock: two reviewers on one model, against the repo standards and the spec. pstack: reviewers on several models; a finding needs a run that proves it; no spec check |
| Design before code | `codebase-design`, `improve-codebase-architecture` | `architect`, design principles | Pocock: deep-module vocabulary and a report over the whole codebase. pstack: two candidate type shapes for one change |
| Debug | `diagnosing-bugs` | bug fix playbook, `principle-fix-root-causes` | Pocock: one skill with six phases. pstack: a playbook inside `poteto-mode` |
| Prototype | `prototype` | prototype playbook, `principle-exhaust-the-design-space` | Pocock: a skill the model may start. pstack: a playbook inside `poteto-mode` |
| Parallel build | `implement-spec` | `swarm`, `arena` | Pocock: one worker for each ticket of a spec, then a merge. pstack: workers on cloud agents (`swarm`) or rival solutions to one task (`arena`); no ticket graph |
| Pull request text | `pr` | opening a PR playbook, `technical-writing` | Pocock: a fixed body template. pstack: a playbook that also uses the Cursor PR tool |
| Understand before work | `grilling`, `grill-me`, `grill-with-docs` | `in-your-own-words`, `sharpen`, `reframe` | Pocock interviews the user round by round. pstack restates the request and asks nothing in rounds |
| Read to answer | `research` | `how`, `why`, `recall` | Pocock: external primary sources into one file. pstack: the codebase, its history, and earlier sessions |
| Handoff | `handoff` | session pickup and pause safely playbooks, `recall` | Pocock writes a document. pstack reads Cursor transcripts |
| Say it plainly | `wait-what` | `bro`, `ketchup` | Same job; `ketchup` also covers a time span |
| Learn from a session | `retro` | `reflect`, `correct` | Pocock improves the agent environment as a whole. pstack edits skills (`reflect`) or adds a structural guard (`correct`) |
| Router | `ask-matt` | `poteto-help`, `poteto-mode` | `poteto-mode` also runs the work; `ask-matt` only points |
| Setup | `setup-matt-pocock-skills` | `setup-pstack` | Different content: tracker, labels and docs for Pocock; a model for each role for pstack |
| Writing for agents | `writing-for-agents` | authoring a skill playbook, `technical-writing`, `unslop` | Pocock: a reference. pstack: a playbook and prose rules |
| Issue intake | `triage` | benny `triage-issue-reports` | Pocock: a skill the user runs on the tracker. pstack: a Cursor automation fed from Slack |
| Domain model | `domain-modeling` | `principle-model-the-domain` | Pocock writes a glossary and decision records. pstack shapes the code types |

### What each pack depends on

Pocock (source P):

- One skill calls another with the words "Call the Skill tool with ...". The skills that do this: `grill-me`, `grill-with-docs`, `implement`, `implement-spec`, `improve-codebase-architecture`, `retro`, `tdd`, `triage`, `wayfinder`, `setup-ts-deep-modules`, `handoff`. "Skill tool" is the Claude Code name.
- Setup step: `to-spec`, `to-tickets`, `triage`, `wayfinder` and `implement-spec` need the files that `setup-matt-pocock-skills` writes.
- Subagents: `code-review`, `codebase-design`, `improve-codebase-architecture`, `research`, `implement-spec` and `chief-of-staff` start subagents. `implement-spec` needs a worktree for each background subagent.
- Claude Code only: `claude-handoff` (the `claude` CLI) and `git-guardrails-claude-code` (a Claude Code hook).

pstack (source C):

- Cursor `Task` tool with `subagent_type`, `run_in_background` and a `model` for each role: `poteto-mode`, `arena`, `swarm`, `interrogate`, `how`, `recall`, `no-comments`.
- Models from several vendors in one run: `arena`, `interrogate`, `show-me-your-work`.
- Cursor only: cloud agents (`swarm`), Automations (`make-bot-ui`, benny), Bugbot, the built-in PR tool, agent transcripts (`recall`, `automate-me`, `show-me-your-work`), and the built-ins `/loop` and `create-skill`.
- Not in the plugin: `/deslop`, `control-cli` and `control-ui`, which `pstack/README.md` places in the `cursor-team-kit` plugin.
- `pstack/docs/harness/claude-code.md` at C is the only harness adapter. It maps `Task` to `Agent`, `AskQuestion` to `AskUserQuestion`, and `environment: "cloud"` to `isolation: "worktree"`. It says to omit the model for a model that is not from Anthropic, so a multi-vendor panel runs on one vendor. It marks Automations, Bugbot, cloud agents and the PR tool as skipped in Claude Code. `pstack/docs/harness/` has no file for omp or pi.

omp and pi:

- omp 19.1.0 (source OMP): `skills.md` says a skill reaches the model through `read` on `skill://...` and through a `/skill:<name>` command. It names no "Skill tool". It reads `disable-model-invocation` as hide. It lists skill providers for Claude, Claude plugins, Agents and Codex folders.
- omp 19.1.0 (source OMP): the `task` tool takes `agent`, `effort` (`lo`, `med`, `hi`), `isolated` and `name` for each task. It has no `subagent_type`, no `model: "opus"`, and no `isolation` key. `task-agent-discovery.md` says omp skips `.claude/agents`, takes agents from Claude marketplace plugin roots when that provider is on, and drops their `model`. It gives `task.maxRecursionDepth` a default of 2.
- pi (source PI): the README says pi "skips features like sub-agents and plan mode". `docs/skills.md` documents `disable-model-invocation`, the `/skill:name` command and the `.agents/skills/` folder.
- So under pi, every skill above that starts a subagent has no tool for it. Under omp, subagents exist, but the option names in the skill text do not match the `task` tool.

### Stages without a skill, and the Osmani pack

No stage is empty in both packs. By pack:

| Stage | Pocock | pstack |
|---|---|---|
| ideas | 9 skills | 3 skills (restate, no interview) |
| spec | `to-spec` | none |
| tickets | `to-tickets`, `triage` | none as a slash skill; benny `triage-issue-reports` is an automation |
| build | 8 skills | 7 skills and most playbooks |
| review | 3 skills | 9 skills |

Jobs for which neither pack has a skill, and the Osmani skill for each (source O, `skills/<name>/SKILL.md`):

| Gap | In Pocock or pstack | Osmani skill |
|---|---|---|
| Security review | none | `security-and-hardening` |
| CI/CD pipeline | none (`setup-pre-commit` is a local hook) | `ci-cd-and-automation` |
| Production launch | none (pstack shipping playbook stops at the PR) | `shipping-and-launch` |
| Observability | none | `observability-and-instrumentation` |
| Accessibility | none | `accessibility-engineering` |
| Frontend UI build | none (pstack visual parity playbook only) | `frontend-ui-engineering` |
| API design | none as a named skill (`codebase-design`, `architect` are general) | `api-and-interface-design` |
| Deprecation and migration | one pstack principle, no skill | `deprecation-and-migration` |
| Performance work | pstack only: perf issue playbook, `benchmark-checklist` | `performance-optimization` |
| Spec, for a pstack-only user | none in pstack | `spec-driven-development` |
| Tickets, for a pstack-only user | none in pstack | `planning-and-task-breakdown` |

The Osmani pack has 26 skills at commit `e997ac5`.

### The lead: `hybrid-dev-setup` and `implement-spec` of this repo (source R, commit `d139d84`)

The lead holds.

- `skills/hybrid-dev-skills/hybrid-dev-setup/scripts/install.sh` runs `claude plugin marketplace list --json`, `claude plugin marketplace add cursor/plugins`, `claude plugin list --json`, and `claude plugin install`, `enable` and `update` for `pstack@cursor-plugins`. It installs skills with `npx skills add ... -a claude-code`. It writes the model rule to the user-scope Claude rules file `pstack-models.md`, with only `opus` and `sonnet`. Its check reads `.claude/settings.json`. Without the `claude` CLI the script fails at the plugin step.
- `skills/hybrid-dev-skills/hybrid-dev-setup/SKILL.md` names the build and review steps `/pstack:poteto-mode` and `/pstack:interrogate`. The `pstack:` prefix is the Claude Code plugin namespace.
- `skills/hybrid-dev-skills/implement-spec/SKILL.md` step 1 runs `claude plugin list --json` to find the pstack folder and stops when it prints nothing. It then reads `docs/harness/claude-code.md` of the plugin.
- Step 4 of the same file starts each implementer with `subagent_type: "general-purpose"`, `model: "opus"`, `effort: "medium"` and `isolation: "worktree"`. These are Claude Code option names. The omp `task` tool has `agent`, `effort` with `lo`, `med`, `hi`, and `isolated` (source OMP).
- The same file says "Subagents get no Agent tool", so each implementer runs `poteto-mode` inline. The omp doc gives a recursion depth of 2 by default (source OMP), so this limit is a Claude Code fact, not an omp fact.
- The set this pack installs is 12 Pocock skills. It removes `code-review`, `diagnosing-bugs`, `implement`, `tdd`, `triage`, `pr`, `retro` and 7 more. So the overlaps in the table above are already decided there in favor of pstack for build and review.

### The dated notes in this repo (source R, commit `d139d84`)

`skills/what-skill/references/catalog.md` and `skills/what-skill/references/packs.md` are both dated 2026-10-27. Against the packs at the commits above:

- `catalog.md` lists 38 Pocock skills; the pack has 40. `perfect-docs` and `software-factory` are missing.
- `catalog.md` lists 61 pstack skills; the plugin has 59. It counts the 3 benny automation skills as pstack skills and lacks `reframe`.
- `catalog.md` lists 25 Osmani skills; the pack has 26. `accessibility-engineering` is missing.
- `packs.md` gives Pocock 1.2.3, pstack 0.15.34 and Osmani 0.6.13. The versions now are 1.3.2, 0.15.50 and 0.6.18.
- `packs.md` lists a Pocock skill `resolving-merge-conflicts`; the pack has no such skill now. It places `implement-spec` and `retro` in `in-progress`; both are now in `engineering` and in the plugin. It does not list `pr`, `chief-of-staff`, `perfect-docs` or `software-factory`.
- `packs.md` says 23 pstack playbooks, with one named orchestrate; the plugin has 22 and no orchestrate file. It does not list `reframe`.

## Open edges

- Not tested: whether omp, with its Claude plugin provider on, loads the pstack skills and the `poteto-agent` and `comment-sicko` agents from a plugin that the `claude` CLI installed. The omp docs say it can read such plugin roots; I did not run it.
- Not tested: what an omp or pi model does with the sentence "Call the Skill tool with X". It may read `skill://X`; no primary source states this.
- Not confirmed from a public source: the full behavior of omp subagents. The omp facts here come from omp 19.1.0 and its bundled docs on one machine, not from a public repository at a pinned commit.
- The pi facts come from two files at one commit. I did not check whether a pi package adds subagents.
- The stage of each skill is my reading. A skill such as `research`, `codebase-design` or `arena` fits two stages.
- Sharp question: under omp, should build and review run on pstack through a new adapter file (as `claude-code.md` does for Claude Code), or on the Pocock skills, which need only a subagent tool and a tracker?
- Sharp question: `implement-spec` exists in both this repo and the Pocock pack with the same name and different bodies. Which one should a repo get when both sources are installed?
- Sharp question: do we want the security, CI/CD, launch and observability skills from the Osmani pack, given that `hybrid-dev-setup` at `d139d84` removes 7 Osmani skills and installs none?
