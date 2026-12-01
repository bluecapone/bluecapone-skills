# What can an omp/pi extension do that skills and rules cannot?

Versions read:
- omp: `@oh-my-pi/pi-coding-agent` 19.1.0. Installed binary reports `omp/19.1.0`. Source: `can1357/oh-my-pi` tag `v19.1.0`.
- Pi: `@earendil-works/pi-coding-agent` 1.7.0. Source: `earendil-works/pi` tag `v1.7.0`, `packages/coding-agent/`.
- Repo base commit: `d139d84`.

Read on 2026-12-01. Nothing was run against a model. No `pi` binary is installed on the research machine, so Pi was read from source and docs only.

Shorthand: **omp:** = `https://github.com/can1357/oh-my-pi/blob/v19.1.0/`; **pi:** = `https://github.com/earendil-works/pi/blob/v1.7.0/packages/coding-agent/`.

## Answer

- An extension is code that runs in the harness process and subscribes to its events. It can block a tool call (`tool_call` returns `{ block: true, reason }`), rewrite tool input, add or replace context, and register tools and commands. A skill is text the model may or may not read. A rule is text injected into prompts or matched by pattern. Neither can refuse an action on its own.
- The gate-at-turn-end case is the sharpest split: Pi's `continue: true` on turn boundaries re-invokes the model, and its docs warn that an unconditional `continue: true` "can create an endless loop" (pi:`docs/extensions.md`, the `continue: true` paragraph in the turn-boundary section). A skill has no such hook.
- Load paths and skill discovery differ between the two harnesses. See the leads section.

## Findings

### 1. Extension interface

**omp 19.1.0**
- An extension is a TS/JS module that exports a default factory receiving `pi: ExtensionAPI`. One module can register event handlers, model-callable tools, slash commands, shortcuts, flags, message renderers, and session or message injection (`sendMessage`, `sendUserMessage`, `appendEntry`). Source: omp:`docs/extensions.md`.
- Source: omp:`docs/extensions.md`. Line numbers not re-checked in this pass.

**Pi 1.7.0**
- "Extensions are TypeScript modules that extend Pi's behavior. They can subscribe to lifecycle events, register custom tools callable by the LLM, add commands, and more." Capabilities listed include event interception: "Block or modify tool calls, inject context, customize compaction". Source: pi:`docs/extensions.md`.
- `tool_call` "Can block." Return `{ block: true, reason?, terminate? }` to refuse the call. Verified in this pass: pi:`docs/extensions.md`, the `tool_call` section (grep hit at `*975`, return-value rule at `*987`, example at `*1004`).

**Shared surface (from the two `types.ts` files, not re-checked in this pass)**
- The factory shape, `pi.on`, `registerTool`, `registerCommand`, `sendMessage`, `appendEntry`, and the events `input`, `before_agent_start`, `context`, `tool_call`, `tool_result`, `turn_start`, `turn_end`.

### 2. What skills and rules can and cannot do

- omp describes skills as "passive content" and hooks as "event-driven runtime interceptors that can block/modify behavior during execution". Source: omp:`docs/skills.md`. Line numbers not re-checked.
- omp rules come in three buckets: always-apply (full body in the system prompt), rulebook (name and description listed, body loaded on demand through `rule://`), and TTSR (rules with a `condition` regex, an `astCondition`, or a judged `question`). Source: omp:`docs/rulebook-matching-pipeline.md`. Line numbers not re-checked.
- A rule that matches a pattern can inject text into the stream. It cannot stop a tool call, end a turn, or run code.

Per behaviour (summary of the above and of section 1):

| Behaviour | Skill | Rule | Extension |
|---|---|---|---|
| Add instructions the model may read | yes | yes | yes |
| Block a tool call before it runs | no | no | yes (`tool_call`, `block: true`) |
| Force another model request at turn end | no | no | yes in Pi (turn-boundary `continue`); omp: not verified |
| Register a callable tool | no | no | yes |
| Run code on session events | no | no | yes |

- omp `session_stop` does not fire for subagent sessions (omp:`docs/extensions.md`). Not re-checked in this pass.

### 3. Install, load paths, and living next to skills

**omp 19.1.0**
- Load paths: `<cwd>/.omp/extensions` (current directory only, not ancestors), the user agent directory's `extensions/`, the `extensions:` setting, CLI `-e/--extension`, and installed plugins through `package.json` `omp.extensions` or `pi.extensions`. Source: omp:`docs/extension-loading.md`. Line numbers not re-checked.

**Pi 1.7.0**
- Load paths: the user agent directory's `extensions/` and project `.pi/extensions/`, one level deep. "Project-local `.pi/extensions` entries load only after the project is trusted." Also `packages` and `extensions` in `settings.json`. Source: pi:`docs/extensions.md`. Line numbers not re-checked.
- Skill paths in Pi 1.7.0: `.agents/skills` and `.pi/skills` (the second is trust-gated). Verified in this pass.
- No `.claude/skills` path was found in Pi's source or docs. Verified by search in this pass.

**This repo at commit `d139d84`**
- `git ls-tree` of `d139d84` shows: `.agents`, `.claude`, `.claude-plugin`, `.omp`, `AGENTS.md`, `LICENSE`, `README.md`, `scripts`, `skills`. No `package.json`, no `extensions/`, no root `rules/`, no root `agents/`.

### 4. Stability and update risk

- No stability, semver, or deprecation promise for the extension interface was found in omp:`docs/extensions.md`, omp:`docs/extension-loading.md`, pi:`docs/extensions.md`, pi:`docs/packages.md`, or either README. Searched for "stable", "stability", "semver", "breaking", "backward", "deprecat".
- Changelog counts (verified in this pass): omp has 14 releases between 18.18.8 and 19.1.0, and 8 of them list a "Breaking" entry. Pi has 9 releases from 1.2.0 to 1.7.0, and 6 of them list a breaking change. Inference, not tested: breaking entries suggest extension code may need edits on update; skills are plain text and probably less exposed.

### 5. The four leads

1. **"omp scans one level under a `skills/` root, so a nested pair loads only through a plugin manifest."** Not confirmed in this pass. The scan helper in omp (`packages/coding-agent/src/discovery/helpers.ts`, skill-scan functions) reads one directory and tests `<dir>/<entry>/SKILL.md`. Whether nested skills load through a marketplace manifest was not reproduced here. Treat as an open lead.

2. **"omp lists no pstack skill, although the pstack plugin is in its cache."** Partly observed. The plugin `pstack@cursor-plugins` 0.15.48 is in the cache. In an omp session, `setup-pstack` is loaded, and many other pstack skills are skipped with a `disable-model-invocation` warning. So pstack skills are listed but not all are loaded. Not a clean "no skill" result.

3. **"Pi 1.7.0 reads `.agents/skills` and not `.claude/skills`."** Half confirmed. `.agents/skills` and `.pi/skills` are read (verified). No `.claude/skills` path exists in Pi's source or docs (verified). Not tested with a real model, so the model-side effect is unknown.

4. **"One marketplace catalog entry loaded all five skill folders of this repo in omp, but no rules and no agents."** Not re-checked in this pass. Open lead.

## Open edges

- Nothing here was run against a model. All claims about what an extension can enforce come from docs and source at the two tags, not from a loaded extension. No extension was written or installed.
- Line numbers were removed where they were not re-checked. Items marked "not re-checked" are unverified.
- Lead 1 and lead 4 need a reproduction in omp before they are stated as fact.
- Pi's turn-end `continue` behaviour was read from docs; its runtime effect was not tested.
