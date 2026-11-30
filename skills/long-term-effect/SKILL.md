---
name: long-term-effect
description: Route the long-term effect of a recommendation (durability, base, flexibility) to the maintained skill that covers it, and install that preset plus the always-on rule at user scope. Use when a recommendation, design choice or refactor needs its long-term effect worked out, when a quick fix and a durable option differ, or when setting up a machine for the long-term-effect rule.
---

# Long-term effect

This skill writes no method of its own. It routes each question to a skill someone else maintains, and installs that preset.

The rule is in [rule.md](rule.md). `install.sh` copies it to the user rules of Claude Code and oh-my-pi, so it is in context in every session. Read it now if it is not in context.

`$SKILL_DIR` is the directory that contains this `SKILL.md`.

## Which skill answers which question

| Question | Situation | Skill |
|---|---|---|
| Durability | Replacing or removing an old path, API, dependency or workaround | Osmani `deprecation-and-migration` |
| Base | Shaping a module, or deciding where a seam goes | Pocock `codebase-design` |
| Base | Designing an interface that other code will depend on | Osmani `api-and-interface-design` |
| Base | Code that works but makes the next change hard | Osmani `code-simplification` |
| Base | Finding where the codebase most needs deepening | Pocock `/improve-codebase-architecture` (user-invoked: ask the user to run it) |
| Flexibility | A decision that is hard to reverse, in a repo with a glossary | Pocock `domain-modeling` (ADR and glossary) |
| Flexibility | A decision that is hard to reverse, in any other repo | Osmani `documentation-and-adrs` |

A recommendation that none of these rows covers still states the three answers from the rule. The skills add method, not permission.

## Install

The user runs this, once per machine:

```bash
bash "$SKILL_DIR/scripts/install.sh"
```

It needs `node`/`npx` and GitHub access. The script:

1. Adds the preset at user scope (`npx skills add -g`), from `mattpocock/skills`, `addyosmani/agent-skills` and this repo. It adds only the skills that are missing, so a skill your dotfiles already manage is left alone.
2. Copies `rule.md` to `~/.claude/rules/long-term-effect.md` and `~/.omp/agent/rules/long-term-effect.md`, for each harness that is installed.
3. Checks that every preset skill is present, and fails if one is not.

Run it again after this skill changes, to refresh the rule. To update the upstream skills, run `npx skills update -g`.

## Known gaps

- `hybrid-dev-setup` removes `improve-codebase-architecture` from a repo and warns when it finds it at user scope. The warning is expected on a machine with both setups.
- The rule is one file for two harnesses. oh-my-pi reads `alwaysApply`; Claude Code loads every file in `~/.claude/rules` and ignores that key.
