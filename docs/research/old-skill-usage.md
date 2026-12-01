# Which repos use the four old skills, and how do they install them?

## Answer

1. Five repos use the old skills. The vault installs none and only stores council records. No repo uses the Claude Code plugin marketplace route.
2. `path-council`: a committed copy written by its own `install.sh` in `ai-software`, `hq`, `jarvis` and `ai-teach`, plus this repo in own-repo mode. All four copies are five commits behind `d139d84`.
3. `hybrid-dev-setup` and `implement-spec`: installed with `npx skills add` at project scope and committed in `hq`, `jarvis`, `ai-teach` and `nix-config`, equal to `d139d84`. `ai-software` holds an older generation.
4. `long-term-effect`: only in `nix-config`, as a committed copy that Home Manager links into user scope, with three committed copies of the rule.
5. `what-skill`: only in `ai-software`, as a committed copy.
6. Outside their own folders the skills write rule files, omp agent files, an `AGENTS.md` section, a lock file, a plugin setting, user-scope files and vault notes. Findings lists each one.
7. All three leads hold. The `improve-codebase-architecture` lead holds only in part: the two installers work at different scopes.

## Findings

### What was read

Everything about this repo was read at commit [`d139d84`][base] of `master`. Each private repo was read from a local clone on 2026-12-01, on one Linux machine:

| Repo | Host | Commit read |
|---|---|---|
| `bluecapone/ai-software` | GitHub | `4d3ebe1` |
| `agentic-life/hq` | GitLab | `51ccc5d` |
| `agentic-life/jarvis` | GitLab | `dc9a8d5` |
| `agentic-life/ai-teach` | GitLab | `2288b40` |
| `agentic-life/vault` | GitLab | `b1df446` |
| `bluecapone/nix-config` | GitLab | `82ae5ed` |

For a private repo the source of a claim is the repo and the kind of file. "Equal to commit X" means the committed files were compared byte for byte with this repo at commit X.

### The four names are five skill folders

`hybrid-dev-skills` is a pack folder with no `SKILL.md` of its own. It holds two skills, `hybrid-dev-setup` and `implement-spec`. The name `hybrid-dev-skills` exists only as a folder and as a plugin name. Source: the file list of [`skills/`][skills] and [`.claude-plugin/marketplace.json`][market] at `d139d84`.

### Which repo holds which skill

| Repo | `hybrid-dev-setup`, `implement-spec` | `long-term-effect` | `path-council` | `what-skill` |
|---|---|---|---|---|
| this repo | source only | source only | source, and used in own-repo mode | source only |
| `ai-software` | old `hybrid-dev-setup` copy; `implement-spec` is not ours | no | committed copy | committed copy |
| `hq` | committed copies | no | committed copy | no |
| `jarvis` | committed copies | no | committed copy | no |
| `ai-teach` | committed copies | no | committed copy | no |
| `vault` | no | no | no skill; holds the records | no |
| `nix-config` | committed copies (project scope) | committed copy, linked to user scope | no | no |

Details per skill:

- **`path-council`, four department repos.** `ai-software`, `hq`, `jarvis` and `ai-teach` each track a copy under `.claude/skills/path-council`, the same rule file under `.claude/rules` and `.agents/rules`, and a `## Path council` section in `AGENTS.md`. These are exactly the files that [`skills/path-council/scripts/install.sh`][pc-install] writes. Source: the tracked skill folder, rule files and `AGENTS.md` of each repo.
- **The four copies are stale.** Each copy is equal to commit `590cdb1` of this repo (2026-11-30). Five later commits changed the skill up to `d139d84`. The copies lack `council-lead.md`, `council-worker.md` and `scripts/council-models.sh`, and no department repo has `.omp/agents/council-worker.md` or `.omp/agents/council-lead.md`. Source: byte comparison of each tracked copy with commit `590cdb1` of this repo.
- **`Source:` and `Vault:` lines.** In `ai-software`, `hq` and `ai-teach` both lines hold an absolute path of one machine. In `jarvis` both are relative paths. All four have `Extra criteria: none`. Source: the `AGENTS.md` section of each repo; the values are not copied here.
- **`path-council` in this repo.** Own-repo mode: no skill copy. The repo tracks `.claude/rules/path-council.md`, `.agents/rules/path-council.md`, `.omp/agents/council-worker.md`, `.omp/agents/council-lead.md` and the [`AGENTS.md`][agents] section with `Vault: vault` and `Source: .`. [`.gitignore`][gitignore] ignores `/vault`, a local link to the vault. `bash skills/path-council/scripts/install.sh . --check` exits 0 at `d139d84` (run on 2026-12-01).
- **`hybrid-dev-setup` and `implement-spec`, four repos.** `hq`, `jarvis`, `ai-teach` and `nix-config` each track both skills under `.claude/skills`, equal to `d139d84`. Each tracks a `skills-lock.json` with two entries from this repo and twelve from `mattpocock/skills`, and a `.claude/settings.json` whose only key enables the plugin `pstack@cursor-plugins`. That matches what [`hybrid-dev-setup/scripts/install.sh`][hd-install] installs and checks. Source: the tracked skill folders, lock file and settings file of each repo.
- **`ai-software` is one generation behind.** Its skills sit under `.agents/skills`. Its `hybrid-dev-setup` copy is equal to commit `9078772` (2026-11-23). It still holds `using-hybrid-dev`, which commit `add7c8e` deleted from this repo. Its lock file lists 40 skills from `cursor/plugins` (the npx copies of pstack that the current installer removes), and it has no project settings file for the plugin. Its `implement-spec` folder comes from `mattpocock/skills`, not from this repo. Source: the tracked skill folders and lock file of `ai-software`.
- **`what-skill`.** Only `ai-software` holds it, as a tracked copy equal to `d139d84` (last changed in `8655b94`). Source: the tracked folder of `ai-software`.
- **`long-term-effect`.** Only `nix-config` holds it, as a tracked copy in its dotfiles skills folder, equal to `d139d84`. The rule is tracked three more times: in the Claude Code rules folder of the dotfiles, and in the omp rules folder of each of two hosts (one Linux, one Mac). All three are equal to [`skills/long-term-effect/rule.md`][lte-rule].
- **Vault.** No skill, rule or agent file. Its Council area holds 128 notes dated 2026-11-30 and 2026-12-01: 106 path journals, 9 comparison notes and 11 council project notes. 61 are committed and 67 are not yet committed. Three `ADR` links exist across its six areas, and its `.gitignore` has the line `areas/*/ADR`. Source: the file list and note properties of the vault.

### The install routes

- **Copy by the skill's own script (`path-council`).** `install.sh <repo>` copies the skill to `.claude/skills/path-council`, replaces the old copy, and the user commits the result. `install.sh <repo> --refresh` reads the `Source:` line and installs again from the tracked files at the default branch of that clone's remote. Source: [`install.sh`][pc-install], the `write_self` function and the refresh block.
- **`npx skills add` at project scope (`hybrid-dev-setup`, `implement-spec`, `what-skill`).** The installer calls `npx skills add <source> -a claude-code -y --skill <name>` with no `-g`. The `skills` CLI installs to the project by default and to the user folder with `-g`. Its lock file (version 2) records a content hash and, for a Git source, the commit. Sources: [`hybrid-dev-setup/scripts/install.sh`][hd-install]; the [`skills` README][skills-readme] and [`docs/commands.md`][skills-cmd] at `6de9f49` (2026-12-01).
- **User scope through dotfiles (`long-term-effect`).** [`long-term-effect/scripts/install.sh`][lte-install] copies the skill to the user-scope Claude Code skills folder and the rule to the user-scope rules folders. On the machine read, those targets are links that `nix-config` manages, so the script writes through the links into the `nix-config` clone.
- **Claude Code plugin marketplace.** [`marketplace.json`][market] offers `what-skill`, `hybrid-dev-skills`, `long-term-effect` and `path-council` as plugins, and the [`README.md`][readme] documents `/plugin install`. No project settings file in the six private repos enables a plugin from this repo, and the plugin list of the machine read has none. This route is unused.

### What each skill writes outside its own folder

`hybrid-dev-setup`, from [`install.sh`][hd-install] at `d139d84`:

- In the target repo: one folder per installed skill (eleven Pocock skills plus its own two) and `skills-lock.json`.
- In the target repo: the plugin `pstack@cursor-plugins` at project scope, which the check reads from `.claude/settings.json`.
- At user scope: it overwrites the Claude Code rule file `pstack-models.md` on every run, and adds the `cursor/plugins` marketplace when missing.
- It removes 22 named skills and every lock entry from `cursor/plugins`, at project scope.
- The user may add `.claude/hybrid-dev-allow`, a list of extra skills that the check accepts. `hq` tracks one, with the single entry `path-council`.

`implement-spec`, from its [`SKILL.md`][is-skill]: no install files. At run time it creates an integration branch, one worktree and branch per ticket, and sometimes a draft pull request.

`long-term-effect`, from [`install.sh`][lte-install]: all at user scope.

- A copy of itself in the Claude Code skills folder.
- `long-term-effect.md` in the Claude Code rules folder and in the omp rules folder, for each of the two that exists.
- Up to seven upstream skills that are missing, with `npx skills add -g -a claude-code`: three from `mattpocock/skills` and four from `addyosmani/agent-skills`.

`path-council`, from [`install.sh`][pc-install] and [`SKILL.md`][pc-skill]:

- In the department repo: the skill copy, `.claude/rules/path-council.md`, `.agents/rules/path-council.md`, `.omp/agents/council-worker.md`, `.omp/agents/council-lead.md`, and the `## Path council` section appended to `AGENTS.md`.
- In the vault, at install time: a link `areas/<area>/ADR` to the repo's `docs/adr`, and the line `areas/*/ADR` in the vault's `.gitignore`. The link is made only when the repo has `docs/adr` and the vault has an area named like the repo.
- In the vault, at run time: the area note, the task project note, the council project note, one path journal per path and the comparison note.
- In this repo: the `Vault: vault` line and the ignored `/vault` link.

`what-skill`: nothing outside its folder. [`build-catalog.py`][ws-build] rewrites `references/catalog.md` inside the skill by default.

This repo also names the old skills in [`README.md`][readme] (install lines and one section per skill) and in four plugin entries of [`marketplace.json`][market].

### Machine-level configuration

Source: the Home Manager module and the dotfiles folders of `nix-config`, read 2026-12-01.

- One Home Manager module makes links that point into the `nix-config` clone, outside the Nix store, so a tool that writes through a link changes a tracked file.
- It links every folder of the dotfiles skills folder into both user-scope skills folders (the shared agents folder and the Claude Code folder). `long-term-effect` reaches user scope this way. The skills are not pinned by Nix: the tracked copy is the version.
- It links the Claude Code rule file `long-term-effect.md`, the whole omp rules folder of the Linux host, and the Claude Code rule file `pstack-models.md`. The tracked `pstack-models.md` is equal to the text that [`hybrid-dev-setup/scripts/install.sh`][hd-install] writes.
- The module names `long-term-effect` and `hybrid-dev-setup` in its comments. Nothing in `nix-config` names `path-council` or `what-skill`.
- The Mac host folder holds its own copy of the rule. No file in `nix-config` links that folder.
- On the machine read, the Claude Code user configuration knows the marketplaces `claude-plugins-official` and `cursor-plugins`, and no marketplace of this repo.

### The leads

- **Four repos hold a committed `path-council` copy: holds.** See above.
- **`install.sh --refresh` skips without an error when the skill folder moves: holds.** The refresh block runs `git archive origin/HEAD skills/path-council`. When that path is absent it prints `refresh skipped: no approved version of the skill in <clone>` and exits 0. Test on 2026-12-01 with the script of `d139d84` and throwaway clones: after the folder moved upstream, refresh printed that line, exited 0 and left every installed file unchanged. The same line and exit code appear when the clone on the `Source:` line does not exist. The [`SKILL.md`][pc-skill] step tells the agent to go on when it sees `refresh skipped`.
- **`install.sh --check` cannot see a stale copy when it runs from the installed copy.** The script takes its own folder as the source. Run from inside the department repo it reports `source repo, no copy` and exits 0. Same test as above.
- **`long-term-effect` installs `improve-codebase-architecture` and `hybrid-dev-setup` removes it: holds in part.** [`long-term-effect/scripts/install.sh`][lte-install] lists it in `POCOCK` and adds it at user scope. [`hybrid-dev-setup/scripts/install.sh`][hd-install] lists it in `REMOVE` and calls `npx skills remove` without `-g`, which is project scope per [`docs/commands.md`][skills-cmd]. For user scope it only prints a warning. Both `SKILL.md` files record this as a known gap. On the machine read the skill is absent at user scope and not in the dotfiles of `nix-config`, so `long-term-effect/scripts/install.sh --check` exits 1 with that one line missing.
- **`scripts/lint-skill.sh` requires the name to equal the parent folder and looks two to three levels deep: holds.** [`lint-skill.sh`][lint] fails when `name` differs from the base name of the parent folder, and finds files with `find skills -mindepth 2 -maxdepth 3 -name SKILL.md`. Test: a `SKILL.md` four levels deep with a wrong name was not checked and the script exited 0. A file passed as an argument is checked at any depth. At `d139d84` the script checks seven files and exits 0.

### Other findings

- **`implement-spec` is also a Pocock skill name.** `mattpocock/skills` ships `skills/engineering/implement-spec` at [`fe3b143`][pocock] (2026-11-30), next to `implement` and `improve-codebase-architecture`. `ai-software` holds the Pocock one; the other four repos hold ours.
- **The hybrid check rejects `path-council`.** The check of [`hybrid-dev-setup/scripts/install.sh`][hd-install] exits 1 for any folder in `.claude/skills` or `.agents/skills` that is outside its set and its allow list. `jarvis` and `ai-teach` hold a `path-council` copy and no allow list. Inferred from the source; the check was not run there.
- **`ai-software` has 35 git worktrees.** Each checkout carries its own copy of the tracked skill files.

## Open edges

Not confirmed:

- Only one Linux machine was read. The Mac was not: its user-scope state, and how the Mac copy of the rule reaches the omp rules folder, are unknown.
- Why the four `path-council` copies are five commits behind. The copies already contain the refresh step, and the clone on the `Source:` line exists on the machine read with the current version. Either no council ran from those repos after the five commits, or a refresh ran and was not committed.
- Whether omp loads the copies under `.claude/skills` and `.agents/skills`, and the rule under `.agents/rules`. This ticket did not test omp.
- Whether any open branch or worktree of `ai-software` already moved to the current hybrid set. Only the main checkout was classified.

Questions the findings raise:

- The harness pins Pocock skills and keeps our own `implement-spec`. Pocock now ships a skill with the same name. Which one does the harness load, and does ours need a new name?
- Does the harness keep `improve-codebase-architecture`? One old skill routes to it and the other removes it.
- Three repos commit an absolute `Source:` and `Vault:` path. On a machine with another home folder the refresh skips with exit 0. Does the harness keep a per-repo source line, and if so in which form?
- A silent skip hid nothing here, but a moved or renamed skill folder would freeze every department copy with no error. Should the cut of the old skills leave a stub at `skills/path-council` that fails loudly?
- The migration has two starting points: four repos on the current hybrid set, and `ai-software` on the older one. Does `ai-software` migrate straight to the harness?
- The vault keeps 128 council notes, three `ADR` links and one ignore line. Do the links and the ignore line stay when `path-council` goes?
- `long-term-effect` is the only skill at user scope, and it gets there through `nix-config`. Does the harness keep a user-scope part, given the rule that agents never install at user scope?

[base]: https://github.com/bluecapone/bluecapone-skills/tree/d139d8481bd08da884d08c3372511e25350ad1c6
[skills]: https://github.com/bluecapone/bluecapone-skills/tree/d139d8481bd08da884d08c3372511e25350ad1c6/skills
[market]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/.claude-plugin/marketplace.json
[readme]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/README.md
[agents]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/AGENTS.md
[gitignore]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/.gitignore
[lint]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/scripts/lint-skill.sh
[pc-install]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/path-council/scripts/install.sh
[pc-skill]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/path-council/SKILL.md
[hd-install]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/hybrid-dev-skills/hybrid-dev-setup/scripts/install.sh
[is-skill]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/hybrid-dev-skills/implement-spec/SKILL.md
[lte-install]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/long-term-effect/scripts/install.sh
[lte-rule]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/long-term-effect/rule.md
[ws-build]: https://github.com/bluecapone/bluecapone-skills/blob/d139d8481bd08da884d08c3372511e25350ad1c6/skills/what-skill/scripts/build-catalog.py
[skills-readme]: https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/README.md
[skills-cmd]: https://github.com/vercel-labs/skills/blob/6de9f49a6025650df82d05dabae7a0a5c3f254ad/docs/commands.md
[pocock]: https://github.com/mattpocock/skills/tree/fe3b143d813e0d9f0b22531e4e4c5f239745d643/skills/engineering
