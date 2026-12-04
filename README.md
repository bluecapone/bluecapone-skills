# bluecapone-skills

Agent skills by bluecapone. This repo is both a Claude Code plugin
marketplace (one plugin per skill) and an `npx skills` source.

## Install

**npx skills** (any supported agent):

```bash
npx skills add bluecapone/bluecapone-skills                        # all skills
npx skills add bluecapone/bluecapone-skills -s nlm-research        # one skill
npx skills add bluecapone/bluecapone-skills -s super-productivity
npx skills add bluecapone/bluecapone-skills -s what-skill
npx skills add bluecapone/bluecapone-skills -s hybrid-dev-setup -s implement-spec
```

`npx skills` only copies/symlinks each skill's files (`SKILL.md` + scripts)
into your agent's skill directory. It has **no** postinstall/setup hook or
dependency resolver; per-skill setup below is manual, one-time, per machine.

**Claude Code** plugin marketplace:

```text
/plugin marketplace add bluecapone/bluecapone-skills
/plugin install nlm-research@bluecapone-skills
/plugin install super-productivity@bluecapone-skills
/plugin install what-skill@bluecapone-skills
/plugin install hybrid-dev-skills@bluecapone-skills
```

## Skills

### nlm-research

Multi-source research pipeline: smart source selection, parallel gathering
across web search, Context7, Firecrawl, Fabric, and Grok/X, aggregated into
NotebookLM, queried iteratively for source-grounded synthesis. All local, no
external workflow engine.

- [`skills/nlm-research/SKILL.md`](skills/nlm-research/SKILL.md): the skill definition
- [`skills/nlm-research/scripts/nlm-query.sh`](skills/nlm-research/scripts/nlm-query.sh): `nlm` CLI wrapper used by the pipeline
- [`skills/nlm-research/scripts/merge-results.sh`](skills/nlm-research/scripts/merge-results.sh): dedupes/merges the inlined ensemble web-search results

#### Setup

Run these after installing, before first use:

1. **NotebookLM CLI** (`nlm`, aggregation phase — Phase 3/4):
   ```bash
   uv tool install notebooklm-mcp-cli   # or: pipx install notebooklm-mcp-cli
   nlm login                            # opens a browser-based Google auth flow
   nlm login --check                    # verify auth landed
   ```
2. **agy** (Antigravity CLI, ensemble web-search URL discovery — Phase 2), authenticated:
   ```bash
   # install per https://antigravity.google/ — verify with:
   agy -p "test" --model "Gemini 3.5 Flash (Low)" --print-timeout 30s
   ```
3. **Firecrawl CLI** (paired with agy for ensemble URL discovery, plus deep-content scraping in Phase 2 Batch B):
   ```bash
   npm install -g firecrawl-cli   # or: npx firecrawl <command> per-invocation
   firecrawl config               # set FIRECRAWL_API_KEY
   ```
4. **Fabric** (`fabric-ai`, YouTube/article wisdom extraction):
   ```bash
   go install github.com/danielmiessler/fabric/cmd/fabric@latest
   fabric --setup   # configure an LLM vendor + API key
   ```
   `go install` names the binary `fabric`; this skill calls it as
   `fabric-ai` (to avoid clashing with other tools named `fabric` on
   `PATH`) — alias or symlink it: `ln -s "$(command -v fabric)" ~/go/bin/fabric-ai`.
5. **Context7** — MCP server/plugin providing
   `mcp__*context7__resolve-library-id` / `query-docs`. Configure per your
   agent's MCP setup; this skill assumes it's already reachable and skips
   it (not an error) if the tools aren't present.
6. **Grok** — a `grok:ask` skill/tool your agent exposes for X/current-events
   queries. Optional; skipped if unavailable.

#### No external skill dependencies

`web-search` (URL discovery) is **inlined directly** into
`skills/nlm-research/SKILL.md` (agy + Firecrawl ensemble via
`scripts/merge-results.sh`) — no external skill call for it. This pipeline
has no sibling-skill dependencies of any kind.

### super-productivity

Read and control a running [Super Productivity](https://super-productivity.com/)
desktop app through its Local REST API on `127.0.0.1:3876`: tasks, current
task, Focus Mode state, projects, and tags.

Requirements:

- Super Productivity desktop (Electron) app, running.
- **Settings → Misc → Enable local REST API** turned on. The app writes the
  per-device token to `local-rest-api-token` in its user data folder; the
  bundled helper reads it from there.
- `bash` and `curl` ≥ 7.55.

See [`skills/super-productivity/SKILL.md`](skills/super-productivity/SKILL.md)
and [`skills/super-productivity/scripts/sp-api.sh`](skills/super-productivity/scripts/sp-api.sh).

### what-skill

Recommends which skill from the five software-development packs (Matt Pocock
skills, Addy Osmani agent-skills, pstack, gstack, superpowers) fits a coding
task, and gives the exact install command. Other skills go to `find-skills`.

- [`skills/what-skill/SKILL.md`](skills/what-skill/SKILL.md): the skill definition
- [`skills/what-skill/scripts/build-catalog.py`](skills/what-skill/scripts/build-catalog.py): regenerates the catalog from local clones
- [`skills/what-skill/references/`](skills/what-skill/references/): `catalog.md` (generated) and `packs.md` (pack comparison)

Setup: none to use it. Refreshing the catalog needs `python3`, the local
clones, and network access (each source is checked to be public on GitHub).

### hybrid-dev-skills

A hybrid development flow over two upstream packs: Matt Pocock skills own
ideas, spec and tickets; the pstack Claude Code plugin builds
(`/pstack:poteto-mode`) and reviews (`/pstack:interrogate`). The
`hybrid-dev-skills` pack holds two skills: `hybrid-dev-setup` names the owner
of each stage and installs the setup; `/implement-spec` builds a spec's
tickets, one poteto-mode implementer per ready ticket, in parallel.

- [`skills/hybrid-dev-skills/hybrid-dev-setup/SKILL.md`](skills/hybrid-dev-skills/hybrid-dev-setup/SKILL.md): stage owners and known gaps
- [`skills/hybrid-dev-skills/hybrid-dev-setup/scripts/install.sh`](skills/hybrid-dev-skills/hybrid-dev-setup/scripts/install.sh): installs 12 Pocock skills (planning plus ask-matt) and the pstack plugin, removes the rest, writes the global `~/.claude/rules/pstack-models.md` (opus/sonnet medium) when it is missing
- [`skills/hybrid-dev-skills/implement-spec/SKILL.md`](skills/hybrid-dev-skills/implement-spec/SKILL.md): parallel per-ticket implementers, then interrogate

Setup: run `bash <hybrid-dev-setup dir>/scripts/install.sh` (from wherever
the skill is installed) in the target repo root. It needs `node`/`npx`, the
`claude` CLI and GitHub access. Installing the Claude Code plugin alone does
not install the upstream Pocock skills or the pstack plugin.

Update: run `bash <hybrid-dev-setup dir>/scripts/install.sh --update`. It runs
`npx skills update -p -y` and `claude plugin update pstack@cursor-plugins -s
project`, writes the model rule if it is missing, then checks every skill's source.

### long-term-effect

Makes an agent state the long-term effect of every recommendation: durability,
base and flexibility. The skill writes no method of its own. It routes each
question to a skill someone else maintains (Matt Pocock skills, Addy Osmani
agent-skills), and its installer adds that preset at user scope together with
an always-on rule for Claude Code and oh-my-pi.

- [`skills/long-term-effect/SKILL.md`](skills/long-term-effect/SKILL.md): which skill answers which question
- [`skills/long-term-effect/rule.md`](skills/long-term-effect/rule.md): the always-on rule
- [`skills/long-term-effect/scripts/install.sh`](skills/long-term-effect/scripts/install.sh): the installer

Setup: run `bash skills/long-term-effect/scripts/install.sh --check` to see
what is installed and what is missing; it changes nothing. When something is
missing, run `bash skills/long-term-effect/scripts/install.sh`. It needs
`node`/`npx` and GitHub access. It adds only the preset skills that are
missing, then copies the rule to `~/.claude/rules/` and `~/.omp/agent/rules/`.
Run it again after the skill changes.

### path-council

Runs a council before a task whose path is open. A scout lists the distinct
paths, one path worker per path researches it and writes a path journal, and a
judge compares the journals blind and recommends one path. The department
manager decides and starts the work. The council never decides and never does
the task. Its journals and comparisons are kept in an Obsidian vault.

- [`skills/path-council/SKILL.md`](skills/path-council/SKILL.md): the method, the briefs and the vault record
- [`skills/path-council/rule.md`](skills/path-council/rule.md): the always-on rule
- [`skills/path-council/council-worker.md`](skills/path-council/council-worker.md): the omp agent for the scout and the path workers; it sets their model role
- [`skills/path-council/council-lead.md`](skills/path-council/council-lead.md): the omp agent for the council manager and the judge; it keeps them on the `default` model role, with no prewalk hand-off
- [`skills/path-council/lessons.md`](skills/path-council/lessons.md): lessons, added by pull request only
- [`skills/path-council/scripts/install.sh`](skills/path-council/scripts/install.sh): the installer
- [`skills/path-council/scripts/council-models.sh`](skills/path-council/scripts/council-models.sh): the models check; reads the omp session files and reports the model each council agent ran on (needs `jq`)

Setup: run `bash skills/path-council/scripts/install.sh <repo> --check` in the
department repo to see what is installed and what is missing; it changes
nothing. When something is missing, run
`bash skills/path-council/scripts/install.sh <repo> --vault <path>`, then commit
the new files in that repo. It needs Bash and coreutils only. In this repo the installer skips the copy, because the source is already here. After that the copy updates itself: before each council the department runs `install.sh <repo> --refresh`, which installs again from the clone named on the `Source:` line of the section.

## Quality checks

```bash
scripts/lint-skill.sh   # validates SKILL.md frontmatter (name/description) against the spec
bash skills/path-council/scripts/install.sh . --check   # this repo's own path-council rule and agent copies are current
```
