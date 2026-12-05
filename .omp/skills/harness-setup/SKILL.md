---
name: harness-setup
description: Install the skill harness into a repo as committed project-scope files, verify it, print its status block and move a pin. Use when the user sets up a repo for the harness, runs setup after a fresh clone, asks for the status of the pins and guards, or moves a pinned source or the harness to a new commit.
---

# harness-setup

One script does every step: `scripts/setup.mjs` beside this file. You propose the command and read its output to the user. You never edit `.omp/approval-record.json` or `.omp/config.yml`: only the user approves, with the `approve.mjs` line that the script prints.

The script never commits and writes nothing at user scope. After it passes, commit by naming the paths it changed, never with `git add -A`. The user merges.

## Install into a repo

Ask the user two things first:

- The full commit of the harness to install.
- The vault path on this machine, or "no vault".

Then propose this, run from the root of the target repo:

```bash
harness=$(mktemp -d)
git clone -q https://github.com/bluecapone/bluecapone-skills "$harness"
git -C "$harness" checkout -q <full harness commit>
node "$harness/.omp/skills/harness-setup/scripts/setup.mjs" --vault <vault path>
```

Leave out `--vault` when there is no vault. Add `--host gitlab` or `--host github` when the `origin` remote does not name the host.

The steps, in order:

1. Preflight, read-only. It stops on a working tree that is not clean. It reports the omp version, the fixed version of the `skills` CLI, the three omp settings that `implement-spec` needs, any pinned name in the user's `skills.ignoredSkills`, and any user-scope copy of a pinned name that differs from the pin. It writes none of them.
2. Approval. It compares the sources, commits and names of the harness lock with the approval record. On a gap it stops and prints one `approve.mjs` line per gap. Show the lines to the user and wait. Do not run them.
3. Pinned copies. One `npx skills add` per source at its full commit with the list of names, at project scope, and one more for the renamed Pocock `implement-spec`. It counts the names and compares the lock with the harness lock.
4. Our files from the same harness commit: the skills, the agent files, the rule file, the approval record (only when the repo has none), the project config, the CI file of the host, the Router section of `AGENTS.md` and `.omp/harness-commit`.
5. The three `docs/agents/` files, written when missing and never overwritten. The templates come from `setup-matt-pocock-skills` of `mattpocock/skills`.
6. This machine: the `vault` link with its ignore line, and the hook path of this repo.
7. Old files, only where they exist: it prints and removes each old path, each lock entry that the record does not approve, each `.claude/skills/` copy of a pinned name and the old pstack plugin key. The `## Path council` section becomes the Router section.
8. Verify: `doctor.sh` runs the check script and prints the status block.

## After a fresh clone

A clone has no hook path and no vault link. Run the repo's own copy:

```bash
node .omp/skills/harness-setup/scripts/setup.mjs --vault <vault path>
```

## Verify and status

```bash
sh .omp/skills/harness-setup/scripts/doctor.sh
node .omp/skills/harness-setup/scripts/setup.mjs status --upstream
```

`doctor.sh` is read-only. Its exit status is the status of the check script. The status block ends with `status: clean`, or with `status: not clean:` and the lines to fix. A missing hook path, open host steps, a missing vault and the user's omp settings are reported and leave the block clean. `--upstream` fetches each source and counts the commits that the pin lacks. Without it the block says `not checked`.

## Move a pin

A pin never moves by `npx skills add` alone, because an add overwrites with no warning.

```bash
node .omp/skills/harness-setup/scripts/setup.mjs pin <source> <full commit>
```

1. It prints the diff of the pinned skill folders between the two commits and stops. A skill name that is new upstream and not in the record stops it with an `approve.mjs skill` line for the user.
2. Show the diff to the user and wait. When the user agrees, run the same command with `--go`.
3. With `--go` it installs the new commit in a scratch copy of the repo and runs the checks there. Only when they pass does it copy the lock and the pinned folders back.
4. It prints the `approve.mjs source` line. The record moves when the user runs it. Until then the `lock-record` check fails.

The harness's own commit moves the same way: `pin harness <full commit>` prints the diff of our files, and with `--go` runs the setup of the new commit.

## Known gaps

- The harness pin move has no scratch state. The new files land in the clean working tree, and step 8 checks them before any commit.
- A new upstream name is approved or the pin stays. There is no way to leave one name out.
- An existing `.gitlab-ci.yml` gets the harness job at its end. Move it by hand when that file sets `stages` or `workflow`.
