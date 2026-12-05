#!/usr/bin/env node
// harness-setup. Run it in the target repo, from the checkout of the harness commit to install:
//   setup.mjs [--vault <path>] [--host github|gitlab]   steps 1 to 8
//   setup.mjs status [--upstream]                        the status block, read-only
//   setup.mjs pin <source> <commit> [--go]               move the pin of one source
//   setup.mjs pin harness <commit> [--go]                move the harness commit
// It never commits, never writes the approvals of an existing record and writes nothing at user scope.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { alwaysOnBytes, data, sectionRange } from "./always-on.mjs";
import { SAFE, configText } from "./rules.mjs";

const SKILL = ".omp/skills/harness-setup";
const SCRIPTS = `${SKILL}/scripts`;
const HOOKS = `${SKILL}/hooks`;
const RECORD = ".omp/approval-record.json";
const CONFIG = ".omp/config.yml";
const LOCK = "skills-lock.json";
const PINNED = ".agents/skills";
// Written in a repo that setup installs into. The harness repo itself has none.
const MARKER = ".omp/harness-commit";
const HARNESS_SOURCE = "bluecapone/bluecapone-skills";
const HARNESS_PATHS = [".omp/skills", ".omp/agents", ".omp/rules/harness.md"];
const CI_FILES = { github: ".github/workflows/harness-check.yml", gitlab: ".gitlab-ci.yml" };
const CI_COMMAND = "harness-setup/scripts/ci.sh";
const OMP_SETTINGS = ["task.isolation.enabled", "task.isolation.merge", "async.enabled"];
const USER_SKILL_DIRS = [".omp/agent/skills", ".agents/skills", ".claude/skills"];
const PSTACK_PLUGIN = "pstack@cursor-plugins";
// B10: the plain form installs the generated copies under harness/, so pstack goes in through its subpath.
const ADD_SPEC = { "cursor/plugins": "cursor/plugins/pstack" };
const APPROVE = `node ${SCRIPTS}/approve.mjs`;

// A stop that the user can act on: its message is printed with no stack.
class Stop extends Error {}

function run(command, args, options = {}) {
	return spawnSync(command, args, { encoding: "utf8", maxBuffer: 1 << 30, ...options });
}
// The output of a command that has to work.
function must(command, args, options) {
	const { status, stdout, stderr, error } = run(command, args, options);
	if (status !== 0) throw new Stop(`${command} ${args.join(" ")} failed:\n${error?.message ?? stdout + stderr}`);
	return stdout;
}
// The trimmed output of a git command, or null when it fails.
function git(cwd, ...args) {
	const { status, stdout } = run("git", ["-C", cwd, ...args]);
	return status === 0 ? stdout.trim() : null;
}

const target = git(process.cwd(), "rev-parse", "--show-toplevel");
const source = git(import.meta.dirname, "rev-parse", "--show-toplevel");
// True when the repo runs its own copy: after a fresh clone, or in the harness repo itself.
const own = source === target;

const exists = (path) => lstatSync(join(target, path), { throwIfNoEntry: false });
const read = (path) => readFileSync(join(target, path), "utf8");
const write = (path, text) => {
	mkdirSync(dirname(join(target, path)), { recursive: true });
	writeFileSync(join(target, path), text);
};
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
// A file of the harness commit. The repo's own copy is read from the working tree.
const sourceText = (path) => (own ? read(path) : must("git", ["-C", source, "show", `HEAD:${path}`]));
const hasCopy = (root, name) => existsSync(join(root, PINNED, name, "SKILL.md"));
const skillsVersion = (record) => record.tools?.find((tool) => tool.name === "skills")?.version;

// The lock entries of each source: source -> [[name, entry]].
function bySource(lock) {
	const sources = new Map();
	for (const pair of Object.entries(lock)) sources.set(pair[1].source, [...(sources.get(pair[1].source) ?? []), pair]);
	return sources;
}

// omp reads the user's settings and the repo. Null when omp is not on PATH or the call fails.
function omp(cwd, ...args) {
	const { status, stdout } = run("omp", [...args, "--json"], { cwd });
	return status === 0 ? JSON.parse(stdout) : null;
}

function ompSettings() {
	const values = OMP_SETTINGS.map((key) => [key, omp(target, "config", "get", key)]);
	if (values.some(([, answer]) => answer === null)) return "not checked";
	return values
		.map(([key, { value }]) => `${key}=${value}${key === "task.isolation.enabled" && value !== true ? " (implement-spec needs true)" : ""}`)
		.join(", ");
}

// The user-scope copies of a pinned name that differ from the pinned copy under `root`.
function userScopeDrift(root, names) {
	return names.flatMap((name) => {
		const pin = join(root, PINNED, name, "SKILL.md");
		if (!existsSync(pin)) return [];
		return USER_SKILL_DIRS.filter((dir) => {
			const copy = join(homedir(), dir, name, "SKILL.md");
			return existsSync(copy) && !readFileSync(copy).equals(readFileSync(pin));
		}).map((dir) => `${name} in ~/${dir}`);
	});
}

// Setup may start with a changed record: the user's approve lines of step 2 change these two files.
function requireCleanTree(step) {
	const changed = must("git", ["-C", target, "status", "--porcelain"])
		.split("\n")
		.filter((line) => line && ![RECORD, CONFIG].includes(line.slice(3)));
	if (changed.length) throw new Stop(`${step}: the working tree is not clean. Commit or stash, then run it again.\n${changed.join("\n")}`);
}

// One add per source, with the names it installs as [installed name, upstream name]. A renamed copy takes an add of its own.
function addSource(cwd, version, sourceName, commit, names) {
	const add = (skills, rename) => {
		const spec = `${ADD_SPEC[sourceName] ?? sourceName}#${commit}`;
		const args = [`skills@${version}`, "add", spec, ...skills.flatMap((skill) => ["--skill", skill]), ...rename, "-a", "pi", "-y"];
		console.log(`  npx skills@${version} add ${spec}: ${rename[1] ?? `${skills.length} names`}`);
		must("npx", args, { cwd });
	};
	const plain = names.filter(([name, upstream]) => name === upstream).map(([name]) => name);
	if (plain.length) add(plain, []);
	for (const [name, upstream] of names) if (name !== upstream) add([upstream], ["--rename", name]);
}

// Step 1, read-only.
function preflight(names, record, vault, host) {
	console.log("step 1: preflight");
	requireCleanTree("step 1");
	if (vault !== undefined && !existsSync(vault)) throw new Stop(`step 1: the vault path ${vault} does not exist`);
	if (!Object.hasOwn(CI_FILES, host)) throw new Stop(`step 1: --host is github or gitlab, not ${host}`);
	const ignored = omp(target, "config", "get", "skills.ignoredSkills")?.value?.filter((name) => names.includes(name));
	const drift = userScopeDrift(source, names);
	console.log(`  omp version: ${run("omp", ["--version"]).stdout?.trim() || "omp is not on PATH"}`);
	console.log(`  skills CLI: ${skillsVersion(record) ?? "no version in the approval record"}`);
	console.log(`  omp settings (reported, never written): ${ompSettings()}`);
	console.log(`  pinned names in the user's skills.ignoredSkills: ${ignored ? ignored.join(", ") || "none" : "not checked"}`);
	console.log(`  user-scope drift: ${drift.join(", ") || "none"}`);
}

// Step 2. The harness lock against the record of the repo. Returns nothing, or stops with the approve lines.
function approval(lock, record, harnessRecord) {
	const lines = [...bySource(lock)].flatMap(([name, entries]) => {
		const approved = record.sources.find((entry) => entry.source === name);
		const commit = entries[0][1].commit;
		return [
			...(approved?.commit === commit ? [] : [`source ${name} ${commit}`]),
			...entries.filter(([skill]) => !approved?.skills.includes(skill)).map(([skill]) => `skill ${name} ${skill}`),
		];
	});
	if (!skillsVersion(record)) lines.push(`tool skills ${skillsVersion(harnessRecord)}`);
	if (!lines.length) return console.log(`step 2: the approval record holds ${bySource(lock).size} sources and ${Object.keys(lock).length} names`);
	throw new Stop(
		[
			"step 2: stopped. The approval record of this repo does not hold what this harness commit installs. Nothing was installed.",
			"Only the user approves. Run each line in the repo root, then run setup again:",
			...lines.map((line) => `  ${APPROVE} ${line}`),
		].join("\n"),
	);
}

// Step 3. A source whose names are already in place gets no add, because an add overwrites with no warning.
function pinnedCopies(lock, version) {
	const inPlace = ([name, entry]) => existsSync(join(target, LOCK)) && isDeepStrictEqual(JSON.parse(read(LOCK)).skills[name], entry) && hasCopy(target, name);
	for (const [name, entries] of bySource(lock)) {
		const pending = entries.filter((pair) => !inPlace(pair));
		if (pending.length) addSource(target, version, name, entries[0][1].commit, pending.map(([skill, entry]) => [skill, entry.skillName ?? skill]));
	}
	const wrong = Object.entries(lock).filter((pair) => !inPlace(pair)).map(([name]) => name);
	const counts = [...bySource(lock).values()].map((entries) => entries.length).join(", ");
	if (wrong.length) throw new Stop(`step 3: stopped. ${wrong.length} of ${Object.keys(lock).length} names are not installed as the harness lock has them: ${wrong.join(", ")}`);
	console.log(`step 3: ${Object.keys(lock).length} pinned names installed (${counts})`);
}

// The Router section of the harness goes into AGENTS.md when the file has none. It takes the place of the old section.
function routerSection() {
	const harness = sourceText("AGENTS.md").split("\n");
	const section = harness.slice(...sectionRange(harness, data.agentsHeading));
	const lines = exists("AGENTS.md") ? read("AGENTS.md").split("\n") : [];
	if (sectionRange(lines, data.agentsHeading)) return;
	const [start, end] = sectionRange(lines, data.oldAgentsHeading) ?? [lines.length, lines.length];
	// The repo's extra criteria outlive the old section.
	const criteria = lines.slice(start, end).find((line) => line.startsWith("Extra criteria:"));
	const kept = section.map((line) => (criteria && line.startsWith("Extra criteria:") ? criteria : line));
	write("AGENTS.md", `${[...lines.slice(0, start), "", ...kept, "", ...lines.slice(end)].join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`);
	console.log(start < lines.length ? `  swapped the "${data.oldAgentsHeading}" section of AGENTS.md for "${data.agentsHeading}"` : `  added "${data.agentsHeading}" to AGENTS.md`);
}

// Step 4. Our files, from the harness commit.
function ourFiles(harnessRecord, host) {
	if (own) return console.log("step 4: this repo runs its own copy of the harness, nothing to copy");
	const commit = git(source, "rev-parse", "HEAD");
	// One copy of each of our skills remains: a file that the harness dropped does not stay.
	for (const skill of must("git", ["-C", source, "ls-tree", "--name-only", "HEAD", ".omp/skills/"]).split("\n").filter(Boolean))
		rmSync(join(target, skill), { recursive: true, force: true });
	const archive = spawnSync("git", ["-C", source, "archive", "HEAD", "--", ...HARNESS_PATHS], { maxBuffer: 1 << 30 });
	if (archive.status !== 0) throw new Stop(`step 4: git archive failed:\n${archive.stderr}`);
	must("tar", ["-x", "-C", target], { input: archive.stdout, encoding: "buffer" });

	// A new repo starts from the approvals of the harness, with no dependency and no host step of its own.
	if (!exists(RECORD)) write(RECORD, json({ ...harnessRecord, dependencies: [], hostStepsDone: false }));
	must("node", [join(target, SCRIPTS, "approve.mjs")], { cwd: target });

	// shortcut: an existing .gitlab-ci.yml gets our job at its end; move it by hand when that file sets `stages` or `workflow`.
	const ci = CI_FILES[host];
	if (host === "gitlab" && exists(ci)) {
		if (!read(ci).includes(CI_COMMAND)) write(ci, `${read(ci).trimEnd()}\n\n${sourceText(ci)}`);
	} else write(ci, sourceText(ci));
	routerSection();
	write(MARKER, `${commit}\n`);
	console.log(`step 4: our files of harness commit ${commit}, with ${ci}`);
}

// Step 5. Written when missing, never overwritten.
function agentDocs(host) {
	const docs = { "domain.md": "domain.md", "triage-labels.md": "triage-labels.md", "issue-tracker.md": `issue-tracker-${host}.md` };
	const written = Object.entries(docs).filter(([name]) => !exists(`docs/agents/${name}`));
	for (const [name, template] of written) write(`docs/agents/${name}`, read(`${SKILL}/templates/${template}`));
	console.log(`step 5: docs/agents: ${written.map(([name]) => name).join(", ") || "all three files exist"}${written.length ? " written" : ""}`);
}

const vaultLine = () => (exists("vault") ? `vault -> ${readlinkSync(join(target, "vault"))}${existsSync(join(target, "vault")) ? "" : " (missing on this machine)"}` : "no vault");

// Step 6. This machine: the vault link, its ignore line and the hook path of this repo.
function machine(vault) {
	if (vault !== undefined && !exists("vault")) symlinkSync(resolve(vault), join(target, "vault"));
	const ignore = exists(".gitignore") ? read(".gitignore") : "";
	if (!ignore.split("\n").includes("/vault")) write(".gitignore", `${ignore && `${ignore.trimEnd()}\n`}# Local link to the private vault.\n/vault\n`);
	must("git", ["-C", target, "config", "--local", "core.hooksPath", HOOKS]);
	console.log(`step 6: ${vaultLine()}; hook path set to ${HOOKS}`);
}

// Step 7. The old files of the repo: named old paths, lock entries that the record does not approve, and Claude Code copies of pinned names.
function oldFiles(lock, record) {
	const removed = [];
	const approved = new Map(record.sources.flatMap((entry) => entry.skills.map((name) => [name, entry.source])));
	const current = JSON.parse(read(LOCK));
	const oldEntries = Object.entries(current.skills).filter(([name, entry]) => approved.get(name) !== entry.source).map(([name]) => name);
	for (const name of oldEntries) delete current.skills[name];
	if (oldEntries.length) write(LOCK, json(current));
	removed.push(...oldEntries.map((name) => `the lock entry ${name}`));

	const paths = [...data.oldPaths, ...oldEntries.flatMap((name) => [`${PINNED}/${name}`, `.claude/skills/${name}`]), ...Object.keys(lock).map((name) => `.claude/skills/${name}`)];
	for (const path of new Set(paths)) {
		if (!exists(path)) continue;
		rmSync(join(target, path), { recursive: true, force: true });
		removed.push(path);
	}

	const settings = exists(".claude/settings.json") ? JSON.parse(read(".claude/settings.json")) : {};
	if (settings.enabledPlugins && Object.hasOwn(settings.enabledPlugins, PSTACK_PLUGIN)) {
		delete settings.enabledPlugins[PSTACK_PLUGIN];
		if (!Object.keys(settings.enabledPlugins).length) delete settings.enabledPlugins;
		write(".claude/settings.json", json(settings));
		removed.push(`the ${PSTACK_PLUGIN} key of .claude/settings.json`);
	}
	console.log(`step 7: ${removed.length ? "removed" : "no old files"}`);
	for (const item of removed) console.log(`  removed ${item}`);
}

function install(vault, host = /gitlab/.test(git(target, "remote", "get-url", "origin") ?? "") ? "gitlab" : "github") {
	const lock = JSON.parse(sourceText(LOCK)).skills;
	const harnessRecord = JSON.parse(sourceText(RECORD));
	const record = exists(RECORD) ? JSON.parse(read(RECORD)) : harnessRecord;
	preflight(Object.keys(lock), record, vault, host);
	approval(lock, record, harnessRecord);
	pinnedCopies(lock, skillsVersion(record));
	ourFiles(harnessRecord, host);
	agentDocs(host);
	machine(vault);
	oldFiles(lock, record);
	console.log("step 8: verify. Setup does not commit: the agent commits by naming paths, and the user merges.");
	process.exitCode = spawnSync("sh", [join(target, SCRIPTS, "doctor.sh")], { cwd: target, stdio: "inherit" }).status ?? 1;
}

// The commits of the default branch of a source that the pin does not hold.
function upstreamDistance(sourceName, commit) {
	const dir = mkdtempSync(join(tmpdir(), "harness-upstream-"));
	try {
		// tree:0 fetches the commits with no file.
		if (git(dir, "init", "-q", "--bare") === null || git(dir, "fetch", "-q", "--filter=tree:0", `https://github.com/${sourceName}`, "HEAD") === null) return "not checked";
		const behind = git(dir, "rev-list", "--count", `${commit}..FETCH_HEAD`);
		return behind === null ? "not checked" : behind === "0" ? "up to date" : `${behind} commits behind`;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

// The status block. A line that needs a fix is named in the last line. A missing hook, an open host step,
// a missing vault and a user's omp setting are reported and leave the block clean.
function statusBlock(upstream) {
	const unclean = [];
	const line = (label, make) => {
		let text;
		try {
			text = make(() => unclean.push(label));
		} catch (error) {
			unclean.push(label);
			text = `not checked (${error.message})`;
		}
		console.log(`${label}: ${text}`);
	};
	if (!exists(RECORD) || !exists(LOCK)) throw new Stop(`${target} has no harness: no ${RECORD} or no ${LOCK}. Run setup first.`);
	const record = JSON.parse(read(RECORD));
	const pinned = Object.keys(JSON.parse(read(LOCK)).skills);
	const ours = existsSync(join(target, ".omp/skills")) ? readdirSync(join(target, ".omp/skills")).filter((name) => exists(`.omp/skills/${name}/SKILL.md`)) : [];

	console.log(`Status of the harness in ${target}`);
	line("harness commit", () => (exists(MARKER) ? read(MARKER).trim() : `${git(target, "rev-parse", "HEAD")} (no ${MARKER}: this is the harness repo)`));
	for (const { source: name, commit, tagLabel } of record.sources)
		line(`pin ${name}`, () => {
			const date = git(target, "log", "--reverse", "--format=%cs", `-S${commit}`, "--", LOCK)?.split("\n")[0];
			return `${commit}, tag ${tagLabel ?? "none"}, pinned ${date || "not committed yet"}, upstream ${upstream ? upstreamDistance(name, commit) : "not checked"}`;
		});
	line("names", (flag) => {
		const installed = pinned.filter((name) => hasCopy(target, name)).length;
		const listed = omp(target, "skill", "list")?.skills.map((skill) => skill.name);
		const count = listed?.filter((name) => pinned.includes(name) || ours.includes(name)).length;
		if (installed < pinned.length || (listed && count < pinned.length + ours.length)) flag();
		return `${installed} of ${pinned.length} pinned installed, ${ours.length} of our own; omp lists ${listed ? `${count} of ${pinned.length + ours.length}` : "not checked"}`;
	});
	line("guards", (flag) => {
		const patterns = omp(target, "config", "get", "bash.patterns")?.value;
		const loaded = patterns?.some((rule) => rule.match === "harness-canary*");
		if (loaded === false) flag();
		const ci = Object.values(CI_FILES).filter((path) => exists(path) && read(path).includes(CI_COMMAND));
		return [
			`rules ${loaded === undefined ? "not checked" : loaded ? "loaded" : "NOT loaded"}`,
			git(target, "config", "--local", "core.hooksPath") === HOOKS ? "hook path set" : "hook path NOT set (run setup on this machine)",
			ci.length ? `CI file ${ci.join(", ")}` : "no CI file",
			`host steps ${record.hostStepsDone === true ? "done" : "open"}`,
		].join("; ");
	});
	line("vault", vaultLine);
	line("omp settings", ompSettings);
	line("user-scope drift", (flag) => {
		const drift = userScopeDrift(target, pinned);
		if (drift.length) flag();
		return drift.join(", ") || "none";
	});
	line("always-on text", (flag) => {
		const bytes = alwaysOnBytes(target);
		if (bytes > data.alwaysOnBudgetBytes) flag();
		return `${bytes} of ${data.alwaysOnBudgetBytes} bytes`;
	});
	if (!data.modelRunPassed) console.log("model run: the Build and Review text has not run on a model");
	console.log(`status: ${unclean.length ? `not clean: ${unclean.join(", ")}` : "clean"}`);
}

function withClone(sourceName, use) {
	const dir = mkdtempSync(join(tmpdir(), "harness-pin-"));
	try {
		must("git", ["clone", "-q", `https://github.com/${sourceName}`, join(dir, "upstream")]);
		return use(join(dir, "upstream"), join(dir, "scratch"));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

const waitLine = (name, commit) => console.log(`\nWaiting for the user. After the user has read the diff: node ${SCRIPTS}/setup.mjs pin ${name} ${commit} --go`);

// The harness commit moves by the setup of the new commit, which stops at step 2 on a source, commit or name that the record lacks.
// shortcut: no scratch state here; the new files land in the clean working tree and step 8 checks them before any commit.
function pinHarness(commit, go) {
	if (!exists(MARKER)) throw new Stop(`no ${MARKER}: this is the harness repo, whose commit moves by a commit`);
	withClone(HARNESS_SOURCE, (clone) => {
		process.stdout.write(must("git", ["-C", clone, "diff", "--stat", "--patch", read(MARKER).trim(), commit, "--", ...HARNESS_PATHS, LOCK, ...Object.values(CI_FILES)]));
		if (!go) return waitLine("harness", commit);
		must("git", ["-C", clone, "checkout", "-q", commit]);
		process.exitCode = spawnSync("node", [join(clone, SCRIPTS, "setup.mjs")], { cwd: target, stdio: "inherit" }).status ?? 1;
	});
}

// The pin move. Without --go it shows the diff and stops. With --go it installs the new commit in a scratch copy of the repo,
// runs the checks there and copies the lock and the pinned folders back only when they pass. The record moves by the user's approve line.
function pin(name, commit, go) {
	if (!/^[0-9a-f]{40}$/.test(commit ?? "")) throw new Stop("usage: setup.mjs pin <source|harness> <full commit, 40 hex digits> [--go]");
	if (name === "harness") return pinHarness(commit, go);
	const record = JSON.parse(read(RECORD));
	const approved = record.sources.find((entry) => entry.source === name);
	if (!approved) throw new Stop(`${name} is not an approved source. The user approves it first: ${APPROVE} source ${name} ${commit}`);
	const lock = JSON.parse(read(LOCK)).skills;
	const entries = Object.entries(lock).filter(([, entry]) => entry.source === name);

	withClone(name, (clone, scratch) => {
		const dirs = entries.map(([, entry]) => dirname(entry.skillPath));
		process.stdout.write(must("git", ["-C", clone, "diff", "--stat", "--patch", approved.commit, commit, "--", ...dirs]));

		// shortcut: a skill has the name of its folder, and only the top folders of today's pins are read.
		// Read the `name` key of each SKILL.md when a source names a skill unlike its folder.
		const tops = [...new Set(dirs.map((dir) => dir.split("/")[0]))];
		const skillsAt = (rev) =>
			must("git", ["-C", clone, "ls-tree", "-r", "--name-only", rev, "--", ...tops])
				.split("\n")
				.filter((path) => basename(path) === "SKILL.md")
				.map((path) => basename(dirname(path)));
		const before = skillsAt(approved.commit);
		const unapproved = skillsAt(commit).filter((skill) => !before.includes(skill) && !approved.skills.includes(skill));
		// shortcut: a new name is approved or the pin stays; add a way to leave a name out when a source ships one we do not want.
		if (unapproved.length)
			throw new Stop(
				[
					`\nstopped: ${name} at ${commit} has ${unapproved.length} new skill name(s) that the approval record lacks. The lock and the record stay as they are.`,
					"Only the user approves. Run each line in the repo root, then run the pin move again:",
					...unapproved.map((skill) => `  ${APPROVE} skill ${name} ${skill}`),
				].join("\n"),
			);
		if (!go) return waitLine(name, commit);

		requireCleanTree("pin");
		must("git", ["-C", target, "checkout-index", "--all", `--prefix=${scratch}/`]);
		const copy = (skill) => join(scratch, PINNED, skill);
		for (const [skill] of entries) rmSync(copy(skill), { recursive: true, force: true });
		addSource(scratch, skillsVersion(record), name, commit, approved.skills.map((skill) => [skill, lock[skill]?.skillName ?? skill]));
		const scratchLock = JSON.parse(readFileSync(join(scratch, LOCK), "utf8")).skills;
		const wrong = approved.skills.filter((skill) => scratchLock[skill]?.commit !== commit || scratchLock[skill].source !== name || !hasCopy(scratch, skill));
		if (wrong.length) throw new Stop(`stopped: ${name} at ${commit} did not install ${wrong.join(", ")}. The lock and the record stay as they are.`);

		// The scratch record holds the new commit, so the checks read the state after the user's approval.
		const moved = { ...record, sources: record.sources.map((entry) => (entry === approved ? { ...entry, commit } : entry)) };
		writeFileSync(join(scratch, RECORD), json(moved));
		writeFileSync(join(scratch, CONFIG), configText(moved));
		const check = run("node", [join(import.meta.dirname, "check.mjs"), scratch]);
		process.stdout.write(check.stdout);
		const listed = omp(scratch, "skill", "list")?.skills.map((skill) => skill.name);
		const unlisted = listed ? approved.skills.filter((skill) => !listed.includes(skill)) : [];
		if (check.status !== 0 || unlisted.length)
			throw new Stop(`stopped: the checks fail on the new text${unlisted.length ? `, and omp does not list ${unlisted.join(", ")}` : ""}. The lock and the record stay as they are.`);

		for (const [skill] of entries) rmSync(join(target, PINNED, skill), { recursive: true, force: true });
		for (const skill of approved.skills) cpSync(copy(skill), join(target, PINNED, skill), { recursive: true });
		cpSync(join(scratch, LOCK), join(target, LOCK));
		const tag = git(clone, "describe", "--tags", commit);
		console.log(`\nThe checks pass on the new text. The lock and the copies of ${name} are now at ${commit}.`);
		console.log(`The record moves when the user runs: ${APPROVE} source ${name} ${commit}${tag && SAFE.test(tag) ? ` ${tag}` : ""}`);
		console.log("Until then the lock-record check fails.");
	});
}

const args = process.argv.slice(2);
const value = (flag) => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : undefined);
const has = (flag) => args.includes(flag) && args.splice(args.indexOf(flag), 1).length > 0;
try {
	if (!target || !source) throw new Stop("run setup inside a git repo, from a git checkout of the harness");
	const [vault, host, go, upstream] = [value("--vault"), value("--host"), has("--go"), has("--upstream")];
	const [command, ...rest] = args;
	if (command === undefined) install(vault, host);
	else if (command === "status" && !rest.length) statusBlock(upstream);
	else if (command === "pin" && rest.length === 2) pin(rest[0], rest[1], go);
	else throw new Stop("usage: setup.mjs [--vault <path>] [--host github|gitlab] | status [--upstream] | pin <source|harness> <commit> [--go]");
} catch (error) {
	if (!(error instanceof Stop)) throw error;
	console.error(error.message);
	process.exit(1);
}
