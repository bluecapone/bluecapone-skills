# How do we pin and update third-party skills for omp?

Ticket: https://github.com/bluecapone/bluecapone-skills/issues/6. Everything below was read or run on 2026-12-01. Claims about this repo refer to commit `d139d84`.

## Answer

- Use `npx skills` at project scope: `npx skills add <source> --skill <name> -a pi` copies the skill to `./.agents/skills/<name>/`, a folder omp's docs and source say it reads (not yet seen in a live session), and records source, ref, commit and content hash in `./skills-lock.json`. Commit both.
- Pin Pocock by tag (`mattpocock/skills@v1.3.2`). Pin pstack by commit through its subfolder (`'cursor/plugins/pstack#<sha>'`), because `cursor/plugins` has no tags.
- Update on purpose: `npx skills check` prints a GitHub compare link, then re-run `add` with the new tag or commit and review `git diff` before committing. `skills update` never moves a tag or commit pin.
- A local edit to a third-party skill does not survive: `add` and `update` overwrite it without asking. Only `git subtree` (merge) or a submodule that points at a fork keeps local changes.
- omp's own options give no pin we control. A marketplace plugin is frozen at whatever the catalog held on install day and records no commit; `omp skill install` exists but installs only packages published on the Skillshare registry.
- Install rule: project-scope `skills add`, submodule and subtree write only inside the repo. `skills add -g`, `omp plugin marketplace add`, `omp plugin install` and `omp skill install -g` write at user scope, so the agent proposes them and the user runs them.

## Findings

Source shorthand:

- `SK` = https://github.com/vercel-labs/skills/blob/v1.9.1 (tag `v1.9.1`, commit `e7fd0e9e52f029fe87729d8185cb8caf7049f678`, the code of npm `skills` 1.9.1, the version `npx skills` ran).
- `OMP` = https://github.com/can1357/oh-my-pi/blob/v19.1.0 (tag `v19.1.0`, commit `a7135b8f31826c878734388b648f52bed8da436e`; `omp --version` here prints `omp/19.1.0`).
- `PI` = https://github.com/badlogic/pi-mono/blob/7fd39454b4e233a62156ab39bb6218b8257ea062/packages/coding-agent/docs.
- `GIT` = https://github.com/git/git/blob/v2.56.1 (`git --version` here prints `2.56.1`).
- "Run" means I ran the command in a scratch folder under `/tmp` with a scratch home directory, at project scope, never with `-g`.

### 1. `npx skills`

1. **Where `add` writes.** Project scope is the default; `-g` selects the user scope. For agent `pi` the project folder is `.agents/skills` (`SK/src/agents.ts`, entry `pi`; `SK/docs/agents.md` lists Pi under the universal `.agents/skills/` folder). The CLI has no `omp` agent. Run: `npx skills add mattpocock/skills@v1.3.1 --skill tdd -a pi -y` created `./.agents/skills/tdd/` and `./skills-lock.json` and wrote no skill file under the scratch home.
2. **omp reads that folder.** The `agents` provider loads `.agent/skills` and `.agents/skills` from the project (walking up) and from the user home, and project roots load by default (`OMP/docs/skills.md`, section on source toggles; `OMP/packages/coding-agent/src/discovery/agents.ts`, provider description). I read this in the docs and source and did not start an omp session in the scratch folder to see the skill listed.
3. **What the lock records.** `skills-lock.json` holds, per skill: `source`, `ref`, `commit`, `sourceType`, `skillPath`, `computedHash` (`SK/src/local-lock.ts`, type `LocalSkillLockEntry`; `SK/README.md`, section "Lock File Content Hash"). The file is "meant to be checked into version control" (`SK/src/local-lock.ts`). Run: the entry for `tdd` had `ref: v1.3.1` and `commit: 24fe0ef7737efae15c87225755e9f6f5965e4888`.
4. **Pin syntax.** `owner/repo@<tag or full commit>` (`SK/docs/commands.md`). For a skill inside a monorepo subfolder, `'owner/repo/subpath#<sha>'` works. Run: `'cursor/plugins/pstack#<sha>' --skill unslop` recorded `skillPath: pstack/skills/unslop/SKILL.md` and the sha as both `ref` and `commit`.
5. **pstack needs the subfolder form.** Run: `cursor/plugins@<sha> --skill unslop` resolved to `harness/pstack/claude-code/skills/unslop`, the generated copy, not `pstack/skills/unslop`. `npx skills add cursor/plugins --list` found 61 skills across the whole monorepo; 59 are in `pstack/skills/`.
6. **`update` moves only a moving ref.** `skills update -p` groups lock entries by source and ref, clones that ref, and reinstalls a skill only when the upstream hash differs from the locked hash (`SK/src/update.ts`, function `updateProjectSkills`). Run: with a tag pin, `check` and `update -p -y` both printed "All project skills are up to date" while `v1.3.2` already existed. Moving a tag or commit pin means running `add` again with the new ref; that rewrote the lock to `ref: v1.3.2`, `commit: d1478fcb140db0b93c0c8df17bcfd311844749d0`.
7. **Review before landing.** `skills check` prints a GitHub compare link from the installed commit to the upstream commit and exits 1 when something is behind or locally modified (`SK/docs/commands.md`; `SK/src/update-source.ts`, function `buildGitHubCompareUrl`). `check` is missing from `npx skills --help` in 1.9.1 but ran. The CLI has no dry run for `add` or `update`; because the copy is committed in the repo, `git diff` after the command and before the commit is the review.
8. **Local changes are overwritten.** `check` reports "has local changes" and `list` shows "modified (differs from the lock)". The update path has no guard for local modification (`SK/src/update.ts`). Run: with a local edit plus a new upstream commit on a branch-tracking entry, `update -p -y` printed "Updated demo" and the edit was gone. Run: `add ...@v1.3.2` over an edited `tdd` printed "overwrites: Pi" and replaced the edit. With the copy committed, the lost edit is still in git history.
9. **Restore from the lock.** Run: `npx skills experimental_install --frozen-lockfile -a pi` in an empty folder that held only `skills-lock.json` restored all three locked skills, exit 0. The command name says it is experimental (`SK/docs/commands.md`).
10. **Name collisions between the packs.** Pocock and pstack both ship `tdd` and `teach`. `--rename <new-name>` installs one skill under another folder name, one skill per call (`SK/docs/commands.md`; run: `--rename pstack-tdd`).
11. **Agent detection.** Run inside an agent session, the CLI printed "claude Agent detected — installing non-interactively", so it asks nothing when an agent runs it.
12. **The pack authors point at this tool.** Pocock's README gives `npx skills@latest add mattpocock/skills -a <agent>` with `pi` in the agent list and says "To update, run `npx skills@latest update`, and re-run `add` to pick up new skills" (https://github.com/mattpocock/skills/blob/fe3b143d813e0d9f0b22531e4e4c5f239745d643/README.md).

### 2. omp's own options

13. **Lead confirmed, with a limit.** `omp skill --help` (19.1.0) describes the command as "Install, search, publish, and manage skills on the Skillshare registry (skills.omp.sh)". The project manifest is `.omp/skills.json` (package name to semver range) and the lock is `.omp/skills.lock.json` with `version`, `integrity` and `resolved` (`OMP/packages/coding-agent/src/skillshare/manifest.ts`). `omp skill update` updates "within their ranges" (`OMP/packages/coding-agent/src/cli/skill-cli.ts`). It accepts only `@scope/name` registry packages, not a git or GitHub source, so it pins Pocock or pstack only if someone publishes them to that registry. I did not search the registry for either pack.
14. **How a marketplace plugin is installed and recorded.** `omp plugin install name@marketplace` defaults to user scope; `--scope project` records the install in `.omp/plugins/installed_plugins.json`. The marketplace registry and the plugin cache are user-level in both cases (`OMP/docs/marketplace.md`, sections on scopes and "On-disk layout"). The recorded version comes from the catalog `version`, then `.claude-plugin/plugin.json`, then `plugin.json`, then `package.json`, then the first seven characters of a catalog `sha` (same file).
15. **The pin belongs to the catalog author.** A catalog entry may carry `ref` and `sha` for `github`, `url` and `git-subdir` sources, and the installer clones exactly that (`OMP/docs/marketplace.md`, section on source formats; `OMP/packages/coding-agent/src/extensibility/plugins/marketplace/source-resolver.ts`, function `resolveObjectSource`). `omp plugin marketplace add` takes a URL, `owner/repo` or a local path, with no ref (`.../marketplace/fetcher.ts`, function `classifySource`). The `cursor-plugins` catalog entry for `pstack` is a relative path (`./harness/pstack/claude-code`) with no `version` and no `sha` (https://github.com/cursor/plugins/blob/43fc4fd50d73f4f32cca95cf8563a4c7b24b80c9/.claude-plugin/marketplace.json).
16. **How a plugin is updated.** `omp plugin marketplace update [name]` refreshes the cached catalog. `omp plugin upgrade` with no name "compares only catalog entries that declare `version`"; naming a plugin "always forces a reinstall of the catalog's current version". `--dry-run` previews both. `marketplace.autoUpdate` defaults to `notify`, which only writes to the debug log (`OMP/docs/marketplace.md`, sections on dry run and upgrade behaviour).
17. **Observed on this machine.** The live plugin state read on 2026-12-01 shows `pstack@cursor-plugins` at user scope, version `0.15.48`, installed 2026-11-24, with no commit field. Upstream `pstack/plugin.json` is `0.15.50` at commit `43fc4fd`. `omp plugin upgrade --dry-run` printed "All marketplace plugins are up to date", and `omp plugin upgrade --dry-run pstack@cursor-plugins` printed "Would reinstall ... 0.15.48 -> 0.15.48" against the cached catalog. So the plugin is frozen by accident, not pinned: a fresh install on another machine gets whatever the catalog holds that day, and nothing records which commit is installed.
18. **Reinstall replaces the plugin files.** User and project installs share version-keyed cache folders, "so forcing a reinstall of the same version replaces content used by both scopes" (`OMP/docs/marketplace.md`). An edit inside the plugin cache does not survive, and the cache is outside any repo, so git does not keep it either.
19. **A pin we control is possible only through our own catalog.** This repo already ships a catalog (`.claude-plugin/marketplace.json` at `d139d84`). Per finding 15, an entry there with `"source": "git-subdir"`, the `cursor/plugins` URL, `"path": "pstack"` and a `sha` would pin pstack as a plugin. I did not test this.
20. **Git-spec plugin installs do not fit.** `omp plugin install github:user/repo#ref` exists but is user scope only and needs a `package.json` with an omp or pi manifest (`OMP/docs/plugin-manager-installer-plumbing.md`); neither pack ships one.
21. **Setting made for this case.** `skills.manualSkills` keeps a skill loaded but out of the model's catalog without editing its file: "Use it for third-party skills whose files an update would overwrite" (`OMP/docs/skills.md`). Same-named skills that differ are namespaced as `<namespace>/<name>`; identical copies collapse (same file).
22. **pi.** `pi install git:github.com/user/repo@v1 -l` writes the declaration to `.pi/settings.json`, and "Git tags and commits are also pinned; package updates reconcile the checkout but do not move a configured ref" (`PI/packages.md`). This is pi's package manager, not omp's.

### 3. Plain git options

Run with two scratch repositories (an upstream with one skill, a host repo).

23. **Submodule.** The pin is the gitlink in the host tree: `git ls-tree HEAD vendor/up` prints `160000 commit <sha>` (`GIT/Documentation/git-submodule.adoc`). Update: `git submodule update --remote <path>`, then commit the new gitlink. Review: `git diff --submodule=log <path>` lists the incoming commits before that commit. Local change: with an uncommitted edit the update stopped with "Your local changes ... would be overwritten by checkout" and left the pin alone. With the edit committed inside the submodule, `--remote --merge` merged it, but the host then points at a commit that exists only in the local submodule clone, so sharing it needs a fork.
24. **Subtree.** `git subtree add --prefix=<dir> <repo> <ref> --squash` copies the files into the host repo; the squash commit message records `git-subtree-split: <full upstream sha>`, which is the pin (`GIT/contrib/subtree/git-subtree.adoc`). Review before landing: `git fetch <repo> <ref>` then `git diff HEAD:<dir> FETCH_HEAD`. Update: `git subtree pull --prefix=<dir> <repo> <ref> --squash`. Local change: a committed edit was merged and survived; an edit on the same line as upstream stopped with "CONFLICT (content)"; a dirty working tree was refused.
25. **Vendored copy with a recorded commit.** This is what `npx skills` automates: a plain copy plus a file that records the commit and a content hash (findings 1 and 3). Done by hand it is a clone at a commit, a copy, and a note of the sha; update repeats it, review is `git diff` before the commit, and a local change is overwritten unless it is kept as a patch file and applied again.
26. **Layout cost for submodule and subtree.** They bring the whole upstream tree. omp scans `<skills-root>/<name>/SKILL.md` without recursion (`OMP/docs/skills.md`). Pocock nests skills as `skills/<category>/<name>/` (40 skills in five category folders at `fe3b143`), so each category folder needs its own `skills.customDirectories` entry. pstack's `pstack/skills/<name>/` is flat. `npx skills` flattens on copy and takes only the skills named.

### 4. The install rule

Rule (map Notes): agents never create or install skills or MCP servers at user scope; they propose the exact command for the user to run.

| Option | Writes at user scope | Who runs it |
|---|---|---|
| `npx skills add ... -a pi` (no `-g`) | no (finding 1) | inside the rule for the agent |
| `npx skills add -g`, `npx skills update -g` | yes | agent proposes, user runs |
| `git submodule`, `git subtree`, vendored copy | no | inside the rule for the agent |
| `omp plugin marketplace add` | yes, the marketplace registry is user-level (finding 14) | agent proposes, user runs |
| `omp plugin install` (default scope) | yes | agent proposes, user runs |
| `omp plugin install --scope project` | registry entry in the repo, plugin cache at user level (finding 14) | agent proposes, user runs |
| `omp skill install` (no `-g`) | manifest and lock in `.omp/`; package store under the omp config root (finding 13) | agent proposes, user runs |
| `omp skill install -g` | yes | agent proposes, user runs |

The rule speaks of user scope. Whether a project-scope install by an agent also needs the user's approval is the "No Shadow IT" rule of the map, not this one; see Open edges.

## Open edges

- **pstack is more than skills.** `pstack/` also holds `agents/`, `automations/` and docs (`plugin.json` at `43fc4fd`). `npx skills` copies skills only. I did not check which pstack skills stop working without the plugin's agents (for example a skill that delegates to a pstack agent). If the harness needs them, the choices are the plugin route with our own pinned catalog entry (finding 19, untested) or a subtree of `pstack/`.
- **Not confirmed in a live session.** That omp lists a skill from a project `.agents/skills/` folder written by `npx skills` rests on docs and source (finding 2), not on a run.
- **Not tested.** The `git-subdir` plus `sha` catalog entry of finding 19, including what version omp records for it and whether `omp plugin upgrade` then reinstalls only when the `sha` changes.
- **Two copies of pstack.** With the user-scope plugin still installed and a pinned project copy added, omp collapses identical skills and namespaces differing ones (finding 21). After a pin moves, the two differ, so every pstack skill would appear twice until the plugin is removed.
- **Experimental and moving tool.** `experimental_install` is the only restore-from-lock command, `check` is absent from `--help`, and the `main` branch of `vercel-labs/skills` (commit `6de9f49`) is already restructured compared with `v1.9.1`. Pin the CLI too (`npx skills@1.9.1`) or accept that behaviour may change.
- **Who owns local changes.** If the harness must change a third-party skill, `npx skills` loses that change on every pin move. Is the rule "never edit third-party files, wrap them in our own skill", or do we need subtree for the packs we patch?
- **Does a project-scope install by an agent need the user's approval?** The install rule covers user scope only. Adding a third-party skill to the repo is still new external software under the map's "No Shadow IT" rule.
- **Who moves a pin and when.** No option here updates on its own once pinned by tag or commit. The spec needs a named moment (for example a periodic `npx skills check`) or pins go stale as pstack did (finding 17).
