# How does our implement-spec keep its own lines on top of the Pocock skill through an update?

## Answer

- Keeps our lines: a tag pin that stays on its tag (`update` is a no-op, way A); a git subtree (`pull --squash`), when the edit and the upstream change do not touch the same lines (way B); a sidecar skill next to `implement-spec` (way C).
- Loses our lines: `add` of a newer tag (way A, the only way to move a tag pin), and `update` on a branch-tracking source (way D, CLI 1.9.1). `update -p -y` does not refuse a locally edited file, even when `check` flags it.
- `skills check` exists in 1.9.1 and runs, though `--help` does not list it. It flags local edits and branch updates (exit 1), but for a tag pin it did not mention the newer tag.
- The sidecar keeps our text but duplicates the skill's instructions; it is not an overlay of the same file.
- Our file is not a two-line overlay on Pocock but a rewrite of the subagent steps. The 1.3.1 to 1.3.2 change is two lines our file already has, so a subtree merge of this file is clean.

## Findings

Test setup: scratch repos under `/tmp/wf-overlay-lab`, `HOME` set to a scratch folder, `NO_COLOR=1`. Upstream is a local clone of `mattpocock/skills` at tags `v1.3.1` (commit `24fe0ef`) and `v1.3.2` (commit `d1478fc`). "OUR-LINE-A/B" are two lines we appended and one we replaced in the file, so the survival check is a grep. The real file test is in item 7.

CLI version: `skills@1.9.1` (`npx -y skills@1.9.1`, dist `dist/cli.mjs`). `--help` for 1.10.0 also lacks `check` (earlier run).

1. Way A, tag pin in place. Commands:
   - `npx skills@1.9.1 add mattpocock/skills@v1.3.1 --skill implement-spec -a pi -y` (install to `.agents/skills/implement-spec/`; `skills-lock.json` records `ref: v1.3.1`, `commit: 24fe0ef`).
   - edit the file (two hunks).
   - `npx skills@1.9.1 update -p -y`: "All project skills are up to date". Edit kept. Tag not moved.
   - `npx skills@1.9.1 check`: "✎ implement-spec has local changes", exit 1. It did not mention that `v1.3.2` exists.
   - `npx skills@1.9.1 add mattpocock/skills@v1.3.2 --skill implement-spec -a pi -y`: prints "overwrites: Pi". File is now byte-identical to pristine `v1.3.2`. Both lines lost. Lock moves to `ref: v1.3.2`, `commit: d1478fc`.
2. Way B, git subtree (`--squash`):
   - `git subtree add --prefix=vendor/pocock <pocock> v1.3.1 --squash`, then edit inside `vendor/pocock/skills/engineering/implement-spec/SKILL.md`, then commit.
   - `git subtree pull --prefix=vendor/pocock <pocock> v1.3.2 --squash`: "Auto-merging", 0 conflict markers, both lines survive. The pull brings 72 files (whole Pocock repo, not one skill), so the skill path must be pointed at `vendor/pocock/skills/...`.
3. Way C, sidecar. `npx skills@1.9.1 add ... @v1.3.1` then our lines in `.agents/skills/implement-spec-harness/SKILL.md`, then `npx skills@1.9.1 add ... @v1.3.2 --skill implement-spec`: `implement-spec` overwritten. The sidecar is untouched, so our text survives as a separate skill.
4. Way D, branch-tracking source (a local git repo whose `main` has the 1.3.1 file, then 1.3.2 content committed on it). Built with `git show <tag>:<path>` into a fresh repo, because `git checkout` is blocked by workspace policy in the main checkout:
   - `npx skills@1.9.1 add file:///tmp/wf-overlay-lab/upstream2 --skill implement-spec -a pi -y` (lock has `sourceType: git`, `commit` = the head).
   - edit, then upstream moves to the 1.3.2 content.
   - `npx skills@1.9.1 check`: "↑ implement-spec has an update" and "✎ implement-spec has local changes", exit 1.
   - `npx skills@1.9.1 update -p -y`: "✓ Updated 1 skill". Both lines lost. File == pristine `v1.3.2`.
   - An earlier attempt on a clone that tracked Pocock's default branch was invalid (40 skills, not the pinned tag). It is recorded as such and is not used.
5. `skills check` existence. `--help` (1.9.1 and 1.10.0) lists `add`, `update`, `experimental_install`, `experimental_sync`, and no `check`. The dispatch exists: `dist/cli.mjs:5256` `case "check":`. Behaviour seen in 1.9.1: reports "local changes" and "has an update" for branch sources; exit 1 on either. It does not flag a newer tag for a tag pin (way A).
6. Git and omp/Pi loader. Pi (`packages/coding-agent/src/core/skills.ts` at `cf563a4`, lines 424–453): `skillMap` keeps the first skill per name; a later same-name skill becomes a `collision` diagnostic and is dropped, not renamed. omp (`omp://skills.md`, "Collision and duplicate handling"): the higher-precedence skill keeps the bare name, identical copies collapse, differing copies get `<namespace>/<name>`. `skills.manualSkills` hides matched skills from the model without editing them, "for third-party skills whose files an update would overwrite".
7. Real file test. Our file at `d139d84`, `skills/hybrid-dev-skills/implement-spec/SKILL.md`, is not a two-line overlay on Pocock: it replaces the subagent steps with pstack steps and adds a `claude plugin list` lookup. The v1.3.1 to v1.3.2 change is two inserted lines (`Start every subagent with a fresh context window.`), which our file already contains. `git merge-file -p ours base theirs` on those three files: exit 0, no conflict, output equal to ours. So a subtree update of this file would be clean.
8. Pinning research claims (https://github.com/bluecapone/bluecapone-skills/blob/research/third-party-skill-pinning/docs/research/third-party-skill-pinning.md, findings 7 and 8):
   - "A local edit ... does not survive: `add` and `update` overwrite it." Confirmed for `add` (way A) and for `update` on a moving ref (way D). Not for `update` on a tag pin (way A kept the edit).
   - "Only `git subtree` (merge) or a submodule that points at a fork keeps local changes." Subtree confirmed (way B, non-overlapping edit). Submodule not tested here.
   - "`skills check` is missing from `npx skills --help` in 1.9.1 but ran." Confirmed.

## Open edges

- Same-line conflict under subtree is not tested here. The research reports "CONFLICT (content)" for that case; our file's real edit does not overlap the upstream change, so the clean result does not carry over.
- Way C with `manualSkills` not tested. Hiding the Pocock copy in omp would need `skills.manualSkills: ["implement-spec"]` and would not affect Pi.
- Lab edits were synthetic lines, not our real file (item 7 is the real-file check, merge only, no `skills add` run on it).
- The omp source clone is not in `/tmp/wf-overlay-src`; omp behaviour is from the `omp://skills.md` doc only, not from source.
