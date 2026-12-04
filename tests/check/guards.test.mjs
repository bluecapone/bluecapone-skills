// Run: node --test tests/check/guards.test.mjs
// The guards at commit: the hook, doctor and the CI file of each host.
// Each test works in a scratch repo with a scratch home. Only scratch repos get a hook path.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const here = import.meta.dirname;
const repo = join(here, "../..");
const tmp = mkdtempSync(join(tmpdir(), "harness-guards-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const HOOKS = ".omp/skills/harness-setup/hooks";
const SCRIPTS = ".omp/skills/harness-setup/scripts";
const RECORD = ".omp/approval-record.json";
const CI_FILES = { github: ".github/workflows/harness-check.yml", gitlab: ".gitlab-ci.yml" };
const DEPENDENCY = JSON.stringify({ dependencies: { "left-pad": "1.3.0" } });
// Put together here, so that no file of this repo holds a string that a scanner reports.
const planted = `token = ${"ghp_"}${"aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dF3hJ5"}\n`;
const gitleaks = spawnSync("gitleaks", ["version"]).status === 0;

// No variable of the caller reaches git, so a test never acts on the repo that holds it.
const env = {
	PATH: process.env.PATH,
	HOME: tmp,
	GIT_CONFIG_NOSYSTEM: "1",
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

// A scratch repo with the harness: the passing base tree, the guard files of this repo and the hook path.
// Its first commit passes the hook.
function harnessRepo() {
	const dir = mkdtempSync(join(tmp, "repo-"));
	cpSync(join(here, "fixtures/base"), dir, { recursive: true });
	for (const path of [".omp/skills/harness-setup", ".omp/skills/what-next/allowed-names.json", ...Object.values(CI_FILES)]) cpSync(join(repo, path), join(dir, path), { recursive: true });
	must(git(dir, "init", "-q", "-b", "main"));
	must(git(dir, "config", "core.hooksPath", HOOKS));
	must(git(dir, "add", "-A"));
	must(git(dir, "commit", "-qm", "base"));
	return dir;
}

// A branch of the scratch repo with one commit per set of files. It skips the hook, as a bypassed commit does.
// Returns the commit and leaves the repo on main.
function change(dir, branch, ...commits) {
	must(git(dir, "checkout", "-qb", branch, "main"));
	for (const files of commits) {
		for (const [path, text] of Object.entries(files)) text === null ? rmSync(join(dir, path)) : writeFileSync(join(dir, path), text);
		must(git(dir, "add", "-A"));
		must(git(dir, "commit", "-qm", branch, "--no-verify"));
	}
	const commit = must(git(dir, "rev-parse", "HEAD"));
	must(git(dir, "checkout", "-q", "main"));
	return commit;
}

// A PATH that holds every command of the real PATH except one.
function pathWithout(tool) {
	const bin = mkdtempSync(join(tmp, "bin-"));
	for (const dir of process.env.PATH.split(":").filter(existsSync))
		for (const name of readdirSync(dir))
			if (name !== tool && !lstatSync(join(bin, name), { throwIfNoEntry: false })) symlinkSync(join(dir, name), join(bin, name));
	return bin;
}

const commits = (dir) => must(git(dir, "rev-list", "--count", "HEAD"));

test("the hook refuses a staged fake secret", { skip: !gitleaks && "gitleaks is not installed" }, () => {
	const dir = harnessRepo();
	writeFileSync(join(dir, "notes.txt"), planted);
	must(git(dir, "add", "notes.txt"));
	const { status, output } = git(dir, "commit", "-qm", "secret");
	assert.equal(status, 1, output);
	assert.doesNotMatch(output, /^FAIL /m);
	assert.equal(commits(dir), "1");
});

test("the hook refuses a staged dependency until the approval record has it", () => {
	const dir = harnessRepo();
	writeFileSync(join(dir, "package.json"), DEPENDENCY);
	must(git(dir, "add", "package.json"));
	// The hook reads the index: the dependency is staged and no longer in the working tree.
	rmSync(join(dir, "package.json"));
	const refused = git(dir, "commit", "-qm", "dependency");
	assert.equal(refused.status, 1, refused.output);
	assert.match(refused.output, /^FAIL dependency:/m);
	assert.equal(commits(dir), "1");

	const record = JSON.parse(readFileSync(join(dir, RECORD), "utf8"));
	writeFileSync(join(dir, RECORD), JSON.stringify({ ...record, dependencies: [{ ecosystem: "npm", name: "left-pad" }] }));
	must(git(dir, "add", RECORD));
	must(git(dir, "commit", "-qm", "dependency"));
	assert.equal(commits(dir), "2");
});

test("the hook reports a missing scanner and the commit goes on", () => {
	const dir = harnessRepo();
	writeFileSync(join(dir, "notes.txt"), "nothing to hide\n");
	must(git(dir, "add", "notes.txt"));
	const { status, output } = run("git", ["commit", "-qm", "notes"], dir, { PATH: pathWithout("gitleaks") });
	assert.equal(status, 0, output);
	assert.match(output, /^MISSING gitleaks:/m);
	assert.equal(commits(dir), "2");
});

test("doctor reports a missing hook and a missing scanner, and exits with the status of the check", () => {
	const clone = mkdtempSync(join(tmp, "clone-"));
	must(git(tmp, "clone", "-q", harnessRepo(), clone));
	const doctor = (extra) => run("sh", [join(SCRIPTS, "doctor.sh")], clone, extra);

	const fresh = doctor({ PATH: pathWithout("gitleaks") });
	assert.equal(fresh.status, 0, fresh.output);
	assert.match(fresh.output, /^MISSING hook:/m);
	assert.match(fresh.output, /^MISSING gitleaks:/m);
	assert.match(fresh.output, /^ok ci$/m);

	must(git(clone, "config", "core.hooksPath", HOOKS));
	assert.match(doctor().output, /^ok hook$/m);

	writeFileSync(join(clone, "package.json"), DEPENDENCY);
	const failing = doctor();
	assert.equal(failing.status, 1, failing.output);
	assert.match(failing.output, /^FAIL dependency:/m);
});

// What a runner of each host has when the commands of the CI file start: the folder and the variables.
const runners = {
	github(origin, base, commit) {
		const url = "https://x-access-token:t@github.com/owner/repo";
		return {
			marker: "run: |",
			dir: mkdtempSync(join(tmp, "runner-")),
			variables: { TOKEN: "t", BASE: base, HEAD: commit, GITHUB_REPOSITORY: "owner/repo", GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.${origin}.insteadOf`, GIT_CONFIG_VALUE_0: url },
		};
	},
	gitlab(origin, _base, commit) {
		const dir = mkdtempSync(join(tmp, "runner-"));
		must(git(tmp, "clone", "-q", origin, dir));
		must(git(dir, "checkout", "-q", commit));
		return { marker: "script:", dir, variables: { CI_MERGE_REQUEST_TARGET_BRANCH_NAME: "main", CI_COMMIT_SHA: commit } };
	},
};
for (const [host, runner] of Object.entries(runners)) {
	test(`the ${host} CI file runs the base-branch copy of the script on a change that edits the script`, () => {
		const origin = harnessRepo();
		must(git(origin, "config", "uploadpack.allowAnySHA1InWant", "true"));
		const base = must(git(origin, "rev-parse", "HEAD"));
		const commit = change(origin, "change", { [join(SCRIPTS, "check.mjs")]: "process.exit(0);\n", "package.json": DEPENDENCY });
		const { marker, dir, variables } = runner(origin, base, commit);
		// The commands are the last lines of the CI file.
		const commands = readFileSync(join(repo, CI_FILES[host]), "utf8").split(marker)[1].replace(/^\s*(- )?/gm, "");

		const { status, output } = run("sh", ["-ec", commands], dir, variables);
		assert.equal(status, 1, output);
		assert.match(output, /^FAIL dependency:/m);
		assert.match(output, /^CHANGED guard file: \.omp\/skills\/harness-setup\/scripts\/check\.mjs$/m);
	});
}

test("the CI script passes a harmless change and refuses a secret in a commit of the change", { skip: !gitleaks && "gitleaks is not installed" }, () => {
	const dir = harnessRepo();
	const ci = (commit) => run("sh", [join(SCRIPTS, "ci.sh"), commit], dir);

	const harmless = ci(change(dir, "harmless", { "notes.txt": "nothing to hide\n" }));
	assert.equal(harmless.status, 0, harmless.output);

	// The second commit removes the secret, so only the history of the change holds it.
	const leak = ci(change(dir, "leak", { "notes.txt": planted }, { "notes.txt": null }));
	assert.equal(leak.status, 1, leak.output);
	assert.doesNotMatch(leak.output, /^FAIL /m);
});
