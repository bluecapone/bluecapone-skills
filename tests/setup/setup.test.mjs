// Run: node --test tests/setup/setup.test.mjs
// harness-setup: the eight steps, the status block and the pin move.
// Each test works in scratch repos with a scratch home. The harness is a scratch repo too, with three pinned names
// from two local upstream repos. `npx` is a stand-in that installs from those repos, so no test uses the network.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { alwaysOnBytes, data } from "../../.omp/skills/harness-setup/scripts/always-on.mjs";

const here = import.meta.dirname;
const repo = join(here, "../..");
const tmp = mkdtempSync(join(tmpdir(), "harness-setup-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const SCRIPTS = ".omp/skills/harness-setup/scripts";
const RECORD = ".omp/approval-record.json";
const LOCK = "skills-lock.json";
const POCOCK = "mattpocock/skills";
const PSTACK = "cursor/plugins";
const upstream = join(tmp, "upstream");

mkdirSync(join(tmp, "bin"));
writeFileSync(join(tmp, "bin/npx"), `#!/bin/sh\nexec node "${join(here, "fake-npx.mjs")}" "$@"\n`);
chmodSync(join(tmp, "bin/npx"), 0o755);

// No variable of the caller reaches git, so a test never acts on the repo that holds it.
// Every github.com address resolves to a local upstream repo.
const env = {
	PATH: `${join(tmp, "bin")}:${process.env.PATH}`,
	HOME: tmp,
	UPSTREAM: upstream,
	GIT_CONFIG_NOSYSTEM: "1",
	GIT_CONFIG_COUNT: "1",
	GIT_CONFIG_KEY_0: `url.${upstream}/.insteadOf`,
	GIT_CONFIG_VALUE_0: "https://github.com/",
	GIT_AUTHOR_NAME: "test",
	GIT_AUTHOR_EMAIL: "test@example.invalid",
	GIT_COMMITTER_NAME: "test",
	GIT_COMMITTER_EMAIL: "test@example.invalid",
};

function run(command, args, cwd, extra) {
	const { status, stdout, stderr } = spawnSync(command, args, { cwd, encoding: "utf8", env: { ...env, ...extra } });
	return { status, output: stdout + stderr };
}
const git = (cwd, ...args) => run("git", args, cwd);

// For a step that only sets the scene: it has to work.
function must({ status, output }) {
	assert.equal(status, 0, output);
	return output.trim();
}

function writeFiles(dir, files) {
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		writeFileSync(join(dir, path), text);
	}
}

// Writes the files, commits everything and returns the commit. --no-verify: the scene is not under test.
function commit(dir, files = {}) {
	writeFiles(dir, files);
	must(git(dir, "add", "-A"));
	must(git(dir, "commit", "-qm", "change", "--no-verify"));
	return must(git(dir, "rev-parse", "HEAD"));
}

function newRepo(dir = mkdtempSync(join(tmp, "repo-"))) {
	mkdirSync(dir, { recursive: true });
	must(git(dir, "init", "-q", "-b", "main"));
	return dir;
}

const skill = (name, body) => `---\nname: ${name}\ndescription: Stands for the pinned skill ${name}.\n---\n\n${body}\n`;
// The Pocock text holds the anchors that the check reads.
const pocockText = readFileSync(join(here, "../check/fixtures/base/.agents/skills/pocock-implement-spec/SKILL.md"), "utf8").replace(
	"name: pocock-implement-spec",
	"name: implement-spec\ndescription: Stands for the pinned Pocock skill.",
);
const pocockCommit = commit(newRepo(join(upstream, POCOCK)), { "skills/engineering/implement-spec/SKILL.md": pocockText });
// The generated copies under harness/ sort first, as upstream, so only the subpath form of B10 installs the pinned text.
const pstackCommit = commit(newRepo(join(upstream, PSTACK)), {
	"harness/pstack/claude-code/skills/poteto-mode/SKILL.md": skill("poteto-mode", "The generated text."),
	"harness/pstack/claude-code/skills/tdd/SKILL.md": skill("tdd", "The generated text."),
	"pstack/skills/poteto-mode/SKILL.md": skill("poteto-mode", "The first text."),
	"pstack/skills/tdd/SKILL.md": skill("tdd", "The first text."),
});

// The scratch harness: our files of this working tree, the short stage table of the check fixtures and the two pins.
const harness = newRepo();
for (const path of [".omp/skills", ".omp/agents", ".omp/rules", ".github/workflows/harness-check.yml", ".gitlab-ci.yml", "AGENTS.md"])
	cpSync(join(repo, path), join(harness, path), { recursive: true });
cpSync(join(here, "../check/fixtures/base/.omp/skills/what-next/stages.json"), join(harness, ".omp/skills/what-next/stages.json"));
must(run("npx", ["skills@1.9.1", "add", `${POCOCK}#${pocockCommit}`, "--skill", "implement-spec", "--rename", "pocock-implement-spec", "-a", "pi", "-y"], harness));
must(run("npx", ["skills@1.9.1", "add", `${PSTACK}/pstack#${pstackCommit}`, "--skill", "poteto-mode", "--skill", "tdd", "-a", "pi", "-y"], harness));
const harnessRecord = {
	...JSON.parse(readFileSync(join(repo, RECORD), "utf8")),
	sources: [
		{ source: POCOCK, commit: pocockCommit, tagLabel: null, skills: ["pocock-implement-spec"] },
		{ source: PSTACK, commit: pstackCommit, tagLabel: null, skills: ["poteto-mode", "tdd"] },
	],
	dependencies: [],
	hostStepsDone: false,
};
writeFiles(harness, { [RECORD]: `${JSON.stringify(harnessRecord, null, 2)}\n` });
must(run("node", [join(SCRIPTS, "approve.mjs")], harness));
const harnessCommit = commit(harness);

// Setup from the harness checkout, run in the target repo.
const setup = (dir, ...args) => run("node", [join(harness, SCRIPTS, "setup.mjs"), ...args], dir);
// The repo's own copy of a script, as after a fresh clone.
const own = (dir, script, ...args) => run("node", [join(SCRIPTS, script), ...args], dir);
const read = (dir, path) => readFileSync(join(dir, path), "utf8");
const exists = (dir, path) => lstatSync(join(dir, path), { throwIfNoEntry: false }) !== undefined;

// A fresh clone of the committed repo, with the output of its verify step.
function verifyClone(dir, extra) {
	const clone = mkdtempSync(join(tmp, "clone-"));
	must(git(tmp, "clone", "-q", dir, clone));
	return { clone, ...run("sh", [join(SCRIPTS, "doctor.sh")], clone, extra) };
}

function assertClean({ status, output }) {
	assert.equal(status, 0, output);
	assert.doesNotMatch(output, /^FAIL /m);
	assert.match(output, /^status: clean$/m);
}

// An empty repo with the harness installed and committed.
function installed() {
	const dir = newRepo();
	must(setup(dir, "--host", "github"));
	// This commit runs the hook that setup set.
	must(git(dir, "add", "-A"));
	must(git(dir, "commit", "-qm", "harness"));
	return dir;
}

test("setup in an empty repo, then a fresh clone, then verify print a clean status block", () => {
	const dir = newRepo();
	const first = setup(dir, "--host", "github");
	assertClean(first);
	assert.match(first.output, /^step 3: 3 pinned names installed \(1, 2\)$/m);
	assert.match(first.output, /^guards: .*hook path set;/m);
	assert.equal(read(dir, ".omp/harness-commit"), `${harnessCommit}\n`);
	assert.deepEqual(JSON.parse(read(dir, LOCK)), JSON.parse(read(harness, LOCK)));
	assert.deepEqual(JSON.parse(read(dir, RECORD)), harnessRecord);
	for (const path of ["docs/agents/domain.md", "docs/agents/triage-labels.md", "docs/agents/issue-tracker.md", ".github/workflows/harness-check.yml", ".omp/rules/harness.md"])
		assert.ok(exists(dir, path), path);
	assert.ok(!exists(dir, ".gitlab-ci.yml"));

	must(git(dir, "add", "-A"));
	must(git(dir, "commit", "-qm", "harness"));
	const { clone, ...verify } = verifyClone(dir);
	assertClean(verify);
	assert.match(verify.output, new RegExp(`^harness commit: ${harnessCommit}$`, "m"));
	assert.match(verify.output, new RegExp(`^pin ${PSTACK}: ${pstackCommit}, tag none, pinned \\d{4}-\\d\\d-\\d\\d, upstream not checked$`, "m"));
	assert.match(verify.output, /^names: 3 of 3 pinned installed, 6 of our own;/m);
	assert.match(verify.output, /^guards: .*hook path NOT set \(run setup on this machine\); CI file \.github\/workflows\/harness-check\.yml; host steps open$/m);
	assert.match(verify.output, /^vault: no vault$/m);
	assert.match(verify.output, /^model run: /m);
	// The verify step is read-only: the clone still has no hook path.
	assert.equal(git(clone, "config", "--local", "core.hooksPath").status, 1);

	// Setup after the clone runs the repo's own copy and sets this machine up. It adds nothing, because the pins are in place.
	const again = own(clone, "setup.mjs");
	assertClean(again);
	assert.doesNotMatch(again.output, /npx skills/);
	assert.match(again.output, /^guards: .*hook path set;/m);
	assert.equal(must(git(clone, "status", "--porcelain")), "");
});

test("setup in a repo with old files removes them, and a fresh clone verifies clean", () => {
	const dir = newRepo();
	const vault = mkdtempSync(join(tmp, "vault-"));
	const oldPaths = [
		".agents/skills/path-council/SKILL.md",
		".claude/skills/what-skill/SKILL.md",
		".claude/rules/path-council.md",
		".agents/rules/path-council.md",
		".claude/hybrid-dev-allow",
		".agents/skills/grill-me/SKILL.md",
		".claude/skills/grill-me/SKILL.md",
		".claude/skills/tdd/SKILL.md",
	];
	commit(dir, {
		...Object.fromEntries(oldPaths.map((path) => [path, "old\n"])),
		".claude/settings.json": JSON.stringify({ enabledPlugins: { "pstack@cursor-plugins": true, "other@market": true } }),
		[LOCK]: JSON.stringify({ version: 2, skills: { "grill-me": { source: "old/source", commit: "3".repeat(40), skillPath: "skills/grill-me/SKILL.md" } } }),
		"AGENTS.md": "# Project\n\n## Path council\n\nSource: /home/someone/skills\nVault: /home/someone/vault\nExtra criteria: speed\n\n## Build\n\nRun make.\n",
		"docs/agents/domain.md": "ours\n",
	});

	const result = setup(dir, "--vault", vault);
	assertClean(result);
	for (const path of oldPaths) assert.ok(!exists(dir, path), path);
	for (const removed of [".claude/hybrid-dev-allow", ".claude/rules/path-council.md", ".agents/skills/path-council", ".claude/skills/tdd", "the lock entry grill-me", "the pstack@cursor-plugins key of .claude/settings.json"])
		assert.ok(result.output.includes(`  removed ${removed}\n`), `${removed}\n${result.output}`);
	assert.deepEqual(JSON.parse(read(dir, ".claude/settings.json")), { enabledPlugins: { "other@market": true } });
	assert.deepEqual(Object.keys(JSON.parse(read(dir, LOCK)).skills), ["pocock-implement-spec", "poteto-mode", "tdd"]);

	const agents = read(dir, "AGENTS.md");
	assert.match(agents, /^# Project\n\n## Router\n/);
	assert.match(agents, /^Extra criteria: speed$/m);
	assert.match(agents, /\n## Build\n\nRun make\.\n$/);
	assert.doesNotMatch(agents, /Path council|\/home\/someone/);

	assert.equal(read(dir, "docs/agents/domain.md"), "ours\n");
	assert.equal(readlinkSync(join(dir, "vault")), vault);
	assert.match(read(dir, ".gitignore"), /^\/vault$/m);
	assert.match(result.output, new RegExp(`^vault: vault -> ${vault}$`, "m"));

	must(git(dir, "add", "-A"));
	must(git(dir, "commit", "-qm", "harness"));
	assert.equal(must(git(dir, "ls-files", "vault")), "");
	assertClean(verifyClone(dir));
});

test("the always-on text is at most 2000 bytes, and the status block prints it", () => {
	assert.equal(data.alwaysOnBudgetBytes, 2000);
	assert.ok(alwaysOnBytes(repo) <= 2000, `${alwaysOnBytes(repo)} bytes`);
	const dir = installed();
	const { output } = own(dir, "setup.mjs", "status");
	assert.match(output, new RegExp(`^always-on text: ${alwaysOnBytes(dir)} of 2000 bytes$`, "m"));

	// A rule file over the budget makes the block not clean.
	writeFiles(dir, { ".omp/rules/long.md": "x".repeat(2000) });
	assert.match(own(dir, "setup.mjs", "status").output, /^status: not clean: always-on text$/m);
});

test("setup stops at step 2 when the record of the repo lacks a name, and installs nothing", () => {
	const dir = newRepo();
	const sources = harnessRecord.sources.map((source) => (source.source === PSTACK ? { ...source, commit: "4".repeat(40), skills: ["poteto-mode"] } : source));
	commit(dir, { [RECORD]: JSON.stringify({ ...harnessRecord, sources }) });

	const { status, output } = setup(dir);
	assert.equal(status, 1, output);
	assert.match(output, /^step 2: stopped\./m);
	assert.ok(output.includes(`  node ${SCRIPTS}/approve.mjs source ${PSTACK} ${pstackCommit}\n`), output);
	assert.ok(output.includes(`  node ${SCRIPTS}/approve.mjs skill ${PSTACK} tdd\n`), output);
	assert.doesNotMatch(output, /pocock/);
	assert.equal(must(git(dir, "status", "--porcelain")), "");
});

test("a pin move with a new skill name stops until the user approves it", () => {
	const dir = installed();
	const next = commit(join(upstream, PSTACK), {
		"pstack/skills/tdd/SKILL.md": skill("tdd", "The second text."),
		"pstack/skills/code-review/SKILL.md": skill("code-review", "New upstream."),
	});
	const lock = read(dir, LOCK);
	const record = read(dir, RECORD);
	const pin = (...flags) => own(dir, "setup.mjs", "pin", PSTACK, next, ...flags);

	// With or without --go: the new name stops the move and nothing changes.
	for (const stopped of [pin(), pin("--go")]) {
		assert.equal(stopped.status, 1, stopped.output);
		assert.match(stopped.output, /\+The second text\./);
		assert.ok(stopped.output.includes(`  node ${SCRIPTS}/approve.mjs skill ${PSTACK} code-review\n`), stopped.output);
		assert.equal(must(git(dir, "status", "--porcelain")), "");
	}

	// The user approves the name. The move then waits for the user to read the diff.
	must(own(dir, "approve.mjs", "skill", PSTACK, "code-review"));
	const waiting = pin();
	assert.equal(waiting.status, 0, waiting.output);
	assert.match(waiting.output, /^Waiting for the user\./m);
	assert.equal(read(dir, LOCK), lock);

	// With --go the lock and the copies move, and the record waits for the user's line.
	const moved = pin("--go");
	assert.equal(moved.status, 0, moved.output);
	assert.ok(moved.output.includes(`node ${SCRIPTS}/approve.mjs source ${PSTACK} ${next}\n`), moved.output);
	const skills = JSON.parse(read(dir, LOCK)).skills;
	assert.deepEqual(Object.keys(skills), ["code-review", "pocock-implement-spec", "poteto-mode", "tdd"]);
	for (const name of ["code-review", "poteto-mode", "tdd"]) assert.equal(skills[name].commit, next);
	assert.equal(skills["pocock-implement-spec"].commit, pocockCommit);
	assert.match(read(dir, ".agents/skills/tdd/SKILL.md"), /The second text\./);
	assert.ok(existsSync(join(dir, ".agents/skills/code-review/SKILL.md")));
	assert.equal(JSON.parse(read(dir, RECORD)).sources.find((source) => source.source === PSTACK).commit, pstackCommit);
	assert.notEqual(read(dir, RECORD), record);

	const before = own(dir, "check.mjs");
	assert.equal(before.status, 1, before.output);
	assert.match(before.output, /^FAIL lock-record:/m);
	must(own(dir, "approve.mjs", "source", PSTACK, next));
	assertClean(own(dir, "setup.mjs", "status"));
	must(own(dir, "check.mjs"));
});

test("a pin move whose new text fails a check leaves the lock as it is", () => {
	const dir = installed();
	// The new Pocock text lacks the anchors that our implement-spec depends on.
	const next = commit(join(upstream, POCOCK), { "skills/engineering/implement-spec/SKILL.md": skill("implement-spec", "Rewritten upstream.") });
	const { status, output } = own(dir, "setup.mjs", "pin", POCOCK, next, "--go");
	assert.equal(status, 1, output);
	assert.match(output, /^FAIL anchor:/m);
	assert.match(output, /^stopped: the checks fail on the new text/m);
	assert.equal(must(git(dir, "status", "--porcelain")), "");
});

test("the status block names a user-scope copy that differs from the pin", () => {
	const dir = installed();
	const home = mkdtempSync(join(tmp, "home-"));
	writeFiles(home, { ".agents/skills/tdd/SKILL.md": skill("tdd", "A copy of the user.") });
	const { output } = run("node", [join(SCRIPTS, "setup.mjs"), "status"], dir, { HOME: home });
	assert.match(output, /^user-scope drift: tdd in ~\/\.agents\/skills$/m);
	assert.match(output, /^status: not clean: .*user-scope drift/m);
});
