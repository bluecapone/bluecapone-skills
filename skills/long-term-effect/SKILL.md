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

Check first. The check changes nothing, so an agent may run it:

```bash
bash "$SKILL_DIR/scripts/install.sh" --check
```

It prints every preset skill, this skill and each rule copy as `installed` or `missing`, and exits 1 when one is missing or outdated. When it exits 0, stop: there is nothing to install.

When something is missing, the user runs the install:

```bash
bash "$SKILL_DIR/scripts/install.sh"
```

It needs `node`/`npx` and GitHub access. The script:

1. Runs the same check, and stops when nothing is missing.
2. Adds the missing upstream skills at user scope (`npx skills add -g`), from `mattpocock/skills` and `addyosmani/agent-skills`. It never adds or updates a skill that is already installed, so a skill your dotfiles already manage is left alone.
3. Copies this skill, from the directory the script runs in, to `~/.claude/skills/long-term-effect`, when that copy is absent or different.
4. Copies `rule.md` to `~/.claude/rules/long-term-effect.md` and `~/.omp/agent/rules/long-term-effect.md`, for each harness that is installed.
5. Checks again, and fails if anything is still missing.

To update this skill, pull the `bluecapone-skills` clone and run the `install.sh` of that clone: it replaces the installed copy and refreshes the rule. Running the installed copy cannot update itself.

## Known gaps

- `hybrid-dev-setup` removes `improve-codebase-architecture` from a repo and warns when it finds it at user scope. The warning is expected on a machine with both setups.
- The rule is one file for two harnesses. oh-my-pi reads `alwaysApply`; Claude Code loads every file in `~/.claude/rules` and ignores that key.
