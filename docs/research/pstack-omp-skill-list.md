# Why does omp load only setup-pstack from the pinned pstack plugin?

Ticket: https://github.com/bluecapone/bluecapone-skills/issues/21. Everything below was read or run on 2026-12-02 with omp 19.1.0. Claims about this repo refer to commit `d139d84`.

## Answer

- The rule is the plugin manifest plus the frontmatter. A root `plugin.json` that declares the Agent Plugins schema hands the plugin's skills to omp's strict `agent-plugins` loader, and that loader drops any skill whose frontmatter has a key outside six allowed ones.
- pstack at `43fc4fd` declares that schema, and 58 of its 59 skills carry `disable-model-invocation: true`. omp skips those 58 with a warning each. `setup-pstack` is the only skill without the key.
- No catalog entry that points at the upstream folders fixes it: `pstack` and `harness/pstack/claude-code` carry the same manifest line, and `pstack/skills` lists nothing. No setting relaxes the check; disabling the `agent-plugins` provider lists zero skills.
- Smallest change on our side: install by `npx skills add 'cursor/plugins/pstack#<sha>' -a pi --skill '*'` at project scope instead of as a plugin. omp then lists all 59 with no warning and no edit of the pinned files.
- Limit of every working fix: the 58 load with `hide: true`, so the model's catalog still shows only `setup-pstack`. They are reachable by name (`skill://<name>`). omp has no setting that un-hides them.
- Pocock does not have this cause. It has no root `plugin.json`, so omp's permissive loader reads it. As a plugin it lists 27 of 38 skills, because its manifest names 27 folders.

## Findings

Source shorthand:

- `OMP` = https://github.com/can1357/oh-my-pi/blob/v19.1.0 (tag `v19.1.0`, commit `a7135b8f31826c878734388b648f52bed8da436e`). The installed omp 19.1.0 is a compiled binary with no source files, so I read a clone of this tag. `omp --version` prints `omp/19.1.0`. File paths below are relative to `packages/coding-agent` unless they start with `docs/`.
- `PS` = https://github.com/cursor/plugins/tree/43fc4fd50d73f4f32cca95cf8563a4c7b24b80c9 (commit dated 2026-11-30).
- `PO` = https://github.com/mattpocock/skills/tree/v1.3.2 (commit `d1478fcb140db0b93c0c8df17bcfd311844749d0`).
- "Run" means I ran the command in its own scratch folder under `/tmp/wf-pstack-lab` with a scratch home directory and a clean environment, at project scope. The listing is `omp skill list --json`, which needs no model. It prints each skill with `name`, `hide` and `source`, and a list of warnings.

### 1. Reproduction

1. **Same catalog entry as the load test.** The load test on ticket 15 used a local catalog with one entry: `"source": "git-subdir"`, url `https://github.com/cursor/plugins.git`, path `harness/pstack/claude-code`, sha `43fc4fd50d73f4f32cca95cf8563a4c7b24b80c9`. I rebuilt it and ran `omp plugin marketplace add <catalog folder>`, then `omp plugin install pstack@pinned-cursor-plugins --scope project`. omp printed "Installed pstack from pinned-cursor-plugins (0.15.50)".
2. **Listing.** Run: one skill, `setup-pstack`, with `source: agent-plugins:project` and `hide: false`. The installed folder holds 59 `skills/<name>/SKILL.md` files.
3. **omp says why.** The same listing carries 58 warnings. 57 read `[Agent Plugins] [agent-plugins] pstack: Skipping skill "<name>": unexpected frontmatter field "disable-model-invocation"`. One reads the same with field `"paths"`, for `typescript-best-practices`, whose frontmatter has `paths` before `disable-model-invocation`.
4. **Not specific to the pin.** Run in the real environment, read only: the user-scope plugin `pstack@cursor-plugins` 0.15.48 gives the same result, `setup-pstack` listed and 58 skip warnings.

### 2. The rule in omp

5. **A schema line selects the strict loader.** A root `plugin.json` counts as an Agent Plugins package only when its `$schema` starts with `https://agent-plugins.org/schemas/` (`OMP/packages/coding-agent/src/discovery/agent-plugin-format.ts`, line 179: `if (typeof schema !== "string" || !schema.startsWith(AGENT_PLUGIN_SCHEMA_PREFIX)) return { status: "none" };`).
6. **The older loaders then refuse the skills.** `legacyProviderAllowed` returns `true` for a root with no such manifest and `surface === "other"` for a standard root, so skills and MCP are exclusive to the strict loader (`src/discovery/agent-plugin-format.ts`, lines 546 to 551). The `claude-plugins` loader filters its roots through it (`src/discovery/claude-plugins.ts`, lines 42 to 51). `OMP/docs/skills.md` line 95 says the same: "conventional plugin providers defer their skills/MCP discovery to this provider".
7. **The frontmatter schema is closed to six keys.** `SKILL_FIELDS` holds `name`, `description`, `license`, `allowed-tools`, `metadata`, `compatibility` (`src/discovery/agent-plugin-format.ts`, lines 90 to 97). Lines 125 to 127:

   ```ts
   for (const key in frontmatter) {
   	if (!SKILL_FIELDS[key]) return `unexpected frontmatter field "${key}"`;
   }
   ```

8. **A violation drops the skill.** `src/discovery/agent-plugins.ts`, lines 176 to 180: the loader calls `validateAgentSkillFrontmatter`, pushes `Skipping skill "${entry.name}": ${violation}` and returns without adding the skill. The comment above it says "client conventions like `enabled` reject the skill as an unexpected field".
9. **It is documented.** "Agent Plugins packages use stricter Agent Skills validation instead of the permissive scanner: required name/description, directory-name agreement, valid naming, and a closed frontmatter field set. OMP-specific fields such as `hide` and `enabled` are not accepted there." (`OMP/docs/skills.md`, line 63).
10. **Where the six keys come from.** The Agent Plugins page says `skills/` "contains Agent Skills in the format defined by the Agent Skills specification" (https://agent-plugins.org/, read 2026-12-02). The reference validator of that specification has the same six `ALLOWED_FIELDS` and reports "Unexpected fields in frontmatter" for any other key (https://github.com/agentskills/agentskills/blob/83021e2be457a9b6679148719c1f6074f0ad975e/skills-ref/src/skills_ref/validator.py, lines 15 to 22 and 108 to 112).
11. **No limit and no layout cause.** The strict loader reads every immediate child of `skills/` (`src/discovery/agent-plugins.ts`, lines 100 to 103). pstack's layout is flat, `skills/<name>/SKILL.md`, and all 59 were read: one accepted, 58 rejected by name in the warnings.

### 3. What in pstack triggers it

12. **The schema line.** `PS/pstack/plugin.json` and `PS/harness/pstack/claude-code/plugin.json` are identical and both start with `"$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"`. The adapter's `.claude-plugin/plugin.json` has it too. `PS/pstack/.cursor-plugin/plugin.json` does not.
13. **The frontmatter.** Over the 59 skills: `name` 59, `description` 59, `disable-model-invocation: true` 58, `paths` 1 (`typescript-best-practices`), `icon` 1 and `color` 1 (both `poteto-mode`). `setup-pstack` is the only skill with just `name` and `description`. The counts are the same in `PS/pstack/skills` and in the adapter copy.
14. **The key is a Claude Code field.** Claude Code documents `disable-model-invocation`: "Set to `true` to prevent Claude from automatically loading this skill. Use for workflows you want to trigger manually with `/name`." (https://code.claude.com/docs/en/skills, frontmatter reference, read 2026-12-02). So the package declares the portable format and ships a field of one client.
15. **Control: the schema line and the key together are the cause.** Run with two synthetic plugins, each with one plain skill and one skill that adds `disable-model-invocation: true`. With the schema line in a root `plugin.json`: the plain skill is listed and the other is skipped with the same warning. With only a `.claude-plugin/plugin.json` and no schema line: both are listed through `claude-plugins`, the second with `hide: true`.
16. **Control on the real package.** Run: a copy of the adapter folder with one line removed, the `$schema` line of the root `plugin.json` (one file differs). omp lists 59 skills through `claude-plugins`, 58 with `hide: true`, no warning. This edits a pinned file, so it is proof of cause and not a fix.

### 4. Candidate fixes, each tested by a listing

Columns: skills listed, of which visible to the model (`hide: false`), warnings.

| Fix | Listed | Visible | Warnings | Verdict |
|---|---|---|---|---|
| Baseline: catalog path `harness/pstack/claude-code` | 1 | 1 | 58 | the problem |
| Catalog path `pstack` | 1 | 1 | 58 | no fix, same manifest line |
| Catalog path `pstack/skills` | 0 | 0 | 0 | no fix, the root has no `skills/` child |
| Setting `disabledProviders: [agent-plugins]` in `.omp/config.yml` | 0 | 0 | 0 | no fix, the older loader still refuses the root |
| Catalog that holds a copy, entry `"source": "./vendor/pstack"` | 1 | 1 | 58 | no fix, the copy keeps its manifest |
| Catalog that holds a copy, entry `"source": "./"` with `"skills": ["./vendor/pstack/skills"]` | 59 | 1 | 0 | works |
| `npx -y skills@1.9.1 add 'cursor/plugins/pstack#<sha>' -a pi --skill '*' -y` | 59 | 1 | 0 | works |
| Copy of `pstack/` in the repo plus `skills.customDirectories: ["vendor/pstack/skills"]` | 59 | 1 | 0 | works from the repo root only |
| Plugin install plus `skills.customDirectories` on the plugin cache `skills` folder | 59 | 1 | 58 | works, fragile |

17. **`npx skills` is the smallest.** One command, no catalog and no setting. It wrote 59 folders under `.agents/skills/` and a `skills-lock.json`, and nothing under the scratch home. omp lists them with `source: agents:project`. This is the install route the pinning ticket already chose, and it confirms that ticket's open edge: omp does list a project `.agents/skills/` folder written by `npx skills`.
18. **The catalog fix needs a copy in the catalog repo.** `claude-plugins` reads the `skills` paths of a catalog entry only when the entry's `source` is `"./"` (`src/discovery/claude-plugins.ts`, lines 104 to 133), and the catalog root must have no schema-bearing `plugin.json`. The pin then lives in how the copy got there (subtree, submodule or plain copy), not in the catalog entry.
19. **The custom directory fix depends on the working folder.** omp expands only `~` in a `skills.customDirectories` entry (`src/extensibility/skills.ts`, lines 486 to 500). Run: the relative entry lists 59 from the repo root and 0 from a subfolder of the same repo.
20. **The cache fix is not portable.** The cache path is absolute, user-level and has the version in its name (`<marketplace>___pstack___0.15.50`), and the 58 warnings stay.
21. **No setting relaxes the strict check.** `validateAgentSkillFrontmatter` takes no option (`src/discovery/agent-plugin-format.ts`, lines 124 to 157), and the catalog field `strict` is "preserved but not used by install/runtime logic" (`OMP/docs/marketplace.md`, line 154).
22. **Listed is not visible.** In every working fix `setup-pstack` is the only skill with `hide: false`. omp sets `hide` when the frontmatter has `hide: true` or `disable-model-invocation: true` (`src/extensibility/skills.ts`, line 280; `OMP/docs/skills.md`, line 59), and hidden skills "are still loaded and remain reachable through `skill://<name>` and `/skill:<name>` when skill commands are enabled" (`OMP/docs/skills.md`, line 166). `skills.manualSkills` "only adds hiding" (same file, line 136). Run: `omp read skill://tdd` returns the skill file in the `npx skills` folder and "Unknown skill: tdd / Available: setup-pstack" in the baseline.

### 5. The Pocock pack

23. **Different loader.** `PO` has no root `plugin.json`, and no JSON file in the repo names the Agent Plugins schema. Its manifest is `.claude-plugin/plugin.json`. So finding 5 gives status "none" and the permissive `claude-plugins` loader reads it.
24. **Run as a plugin.** A catalog entry `{"source": "github", "repo": "mattpocock/skills", "sha": "d1478fcb140db0b93c0c8df17bcfd311844749d0"}` installs as version 1.3.2. omp lists 27 skills, 11 visible and 16 hidden, with no warning. The package holds 38 `SKILL.md` files.
25. **Why 27.** `PO/.claude-plugin/plugin.json` has a `skills` array of 27 folders under `skills/engineering` and `skills/productivity`. The 11 not listed are the 7 under `skills/in-progress` and the 4 under `skills/misc`. The layout is `skills/<category>/<name>/SKILL.md`, which no loader finds without those declared paths (`OMP/docs/skills.md`, line 31).
26. **Same key, different effect.** 23 of the 38 skills carry `disable-model-invocation: true` and 4 carry `argument-hint`. Under the permissive loader the key hides a skill and does not drop it.
27. **Run through `npx skills`.** `npx -y skills@1.9.1 add mattpocock/skills@v1.3.2 -a pi --skill '*' -y` wrote 38 folders. omp lists 38, 15 visible and 23 hidden.

## Open edges

- **Hidden by the pack's design.** Is "omp lists all 59" enough for the harness, or must the model see them? With 58 hidden, the model reaches a pstack skill only when something names it: the user, a rule, or another skill. omp has no setting that un-hides. A route that shows them needs our own text (a router skill or rule that names them) or an edit of the pinned files.
- **Plugin route loses more than skills.** `PS/pstack` also ships `agents/` (`poteto-agent.md`, `comment-sicko.md`) and `automations/`. `npx skills` copies skills only. I did not test which pstack skills need those agents, or whether the plugin and an `npx skills` copy can sit side by side without doubles (the identical `setup-pstack` should collapse; I saw this only in the cache test, where the total stayed 59).
- **Who is off the specification.** omp follows the reference validator; pstack declares the portable schema and ships client-specific keys. A fix upstream is possible on either side (pstack moves the keys under `metadata` or drops the schema line; omp accepts or ignores unknown keys). I did not search either issue tracker.
- **Pi not checked.** This ticket is about omp. Whether Pi 1.7.0 applies a similar check to the same package is not tested.
- **Pocock under the strict rule is inferred, not run.** If Pocock added a schema-bearing root `plugin.json`, findings 7, 11 and 26 predict that the 23 skills with `disable-model-invocation` and the others with `argument-hint` would be dropped and the nested layout would not be scanned at all.
- **Version drift.** The rule was read at omp 19.1.0 only. Pocock was counted at tag v1.3.2 only.
- **Custom directory from a subfolder.** Finding 19 means a relative `skills.customDirectories` entry breaks when omp starts below the repo root. I did not test an absolute path or a `~` path as a workaround, since both leave the repo.
