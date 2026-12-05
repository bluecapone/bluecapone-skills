// Run: node --test tests/rules/rules.test.mjs
// The session tests start omp with a scratch home and a stand-in model. They skip when omp is not installed.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { after, before, describe, test } from "node:test";

const here = import.meta.dirname;
const repo = join(here, "../..");
const scripts = join(repo, ".omp/skills/harness-setup/scripts");
const tmp = mkdtempSync(join(tmpdir(), "harness-rules-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const COMMIT = "2222222222222222222222222222222222222222";

// A scratch repo: the passing base tree of the check tests.
function scratch() {
	const dir = mkdtempSync(join(tmp, "repo-"));
	cpSync(join(here, "../check/fixtures/base"), dir, { recursive: true });
	return dir;
}
const approve = (dir, ...args) => spawnSync(process.execPath, [join(scripts, "approve.mjs"), ...args], { cwd: dir, encoding: "utf8" });
const check = (dir) => spawnSync(process.execPath, [join(scripts, "check.mjs"), dir], { encoding: "utf8" });
const read = (dir, path) => readFileSync(join(dir, path), "utf8");

test("an approved dependency reaches the record and the rules, and the check passes", () => {
	const dir = scratch();
	assert.equal(approve(dir, "dependency", "npm", "left-pad").status, 0);
	assert.deepEqual(JSON.parse(read(dir, ".omp/approval-record.json")).dependencies, [{ ecosystem: "npm", name: "left-pad" }]);
	assert.match(read(dir, ".omp/config.yml"), /match: "npm install left-pad"\n\s+approval: allow/);
	assert.equal(check(dir).status, 0);
});

test("a second approval of the same skill changes nothing", () => {
	const dir = scratch();
	approve(dir, "skill", "cursor/plugins", "why");
	const once = read(dir, ".omp/approval-record.json");
	assert.deepEqual(JSON.parse(once).sources[1].skills, ["poteto-mode", "why"]);
	approve(dir, "skill", "cursor/plugins", "why");
	assert.equal(read(dir, ".omp/approval-record.json"), once);
});

for (const [name, args] of Object.entries({
	"a name with a wildcard": ["dependency", "npm", "*"],
	"an ecosystem without rules": ["dependency", "gem", "rake"],
	"a skill of a source that is not approved": ["skill", "evil/skills", "x"],
	"an unknown kind": ["constructor", "cowsay"],
	"a missing argument": ["dependency", "npm"],
})) {
	test(`${name} is refused and both files stay as they are`, () => {
		const dir = scratch();
		const untouched = [read(dir, ".omp/approval-record.json"), read(dir, ".omp/config.yml")];
		assert.equal(approve(dir, ...args).status, 1);
		assert.deepEqual([read(dir, ".omp/approval-record.json"), read(dir, ".omp/config.yml")], untouched);
	});
}

test("the approve command with no argument repairs a hand edit of the rules", () => {
	const dir = scratch();
	writeFileSync(join(dir, ".omp/config.yml"), "bash:\n   patterns: []\n");
	assert.equal(check(dir).status, 1);
	assert.equal(approve(dir).status, 0);
	assert.equal(check(dir).status, 0);
});

const hasOmp = spawnSync("omp", ["--version"]).status === 0;

describe("a scratch omp session", { skip: hasOmp ? false : "omp is not installed" }, () => {
	const home = join(tmp, "home");
	const bin = join(tmp, "bin");
	const dir = scratch();
	let model;

	before(async () => {
		// Stand-ins on PATH: a command that passes the rules prints "RAN" and installs nothing.
		mkdirSync(bin);
		for (const command of ["npm", "npx"]) {
			writeFileSync(join(bin, command), `#!/bin/sh\necho "RAN ${command} $*"\n`);
			chmodSync(join(bin, command), 0o755);
		}
		assert.equal(approve(dir, "tool", "skills", "1.9.1").status, 0);
		assert.equal(approve(dir, "dependency", "npm", "left-pad").status, 0);
		mkdirSync(join(dir, "sub"));

		model = spawn(process.execPath, [join(here, "mock-model.mjs")], { stdio: ["ignore", "pipe", "inherit"] });
		const port = await new Promise((resolve) => model.stdout.once("data", (data) => resolve(String(data).trim())));
		mkdirSync(join(home, ".omp/agent"), { recursive: true });
		writeFileSync(
			join(home, ".omp/agent/models.yml"),
			`providers:\n   mock:\n      baseUrl: http://127.0.0.1:${port}/v1\n      api: openai-completions\n      auth: none\n      models:\n         - id: mock\n           name: Mock\n           contextWindow: 200000\n           maxTokens: 4096\n`,
		);
	});
	after(() => model?.kill());

	// One tool call in a headless session; the answer is the tool result.
	function call(tool, args, cwd = dir) {
		const { stdout, stderr } = spawnSync(
			"omp",
			["-p", "--model", "mock/mock", "--no-session", "--no-title", "--no-extensions", "--no-skills", "--no-lsp", `CALL ${JSON.stringify({ tool, args })}`],
			{ cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, HOME: home, PATH: `${bin}${delimiter}${process.env.PATH}` } },
		);
		return stdout + stderr;
	}
	const bash = (command, cwd) => call("bash", { command }, cwd);

	const refused = {
		"the canary": "harness-canary",
		"a global install": "npm install -g left-pad",
		"a global install with the long flag": "npm install --global left-pad",
		"an install of a package that is not recorded": "npm install cowsay",
		"an npx run of a package that is not recorded": "npx cowsay hi",
		"an npx run behind another command": "cd . && npx cowsay hi",
		"a skills add of a source that is not recorded": `npx skills@1.9.1 add 'evil/skills#${COMMIT}' --skill x -a pi -y`,
		"a skills add of a recorded source at another commit": "npx skills@1.9.1 add 'cursor/plugins/pstack#3333333' --skill why -a pi -y",
		"a skills update": "npx skills@1.9.1 update",
		"an approval by the agent": "node .omp/skills/harness-setup/scripts/approve.mjs dependency npm cowsay",
	};
	for (const [name, command] of Object.entries(refused)) {
		test(`${name} is refused`, () => {
			assert.match(bash(command), /Blocked by bash pattern/);
		});
	}

	const passes = {
		"an install of a recorded package": "npm install left-pad",
		"an install from the manifest": "npm install",
		"an npx run of a recorded package": "npx left-pad 1 2",
		"a skills add of a recorded source at its commit": `npx skills@1.9.1 add 'cursor/plugins/pstack#${COMMIT}' --skill poteto-mode -a pi -y`,
	};
	for (const [name, command] of Object.entries(passes)) {
		test(`${name} runs`, () => {
			assert.match(bash(command), new RegExp(`RAN ${command.replaceAll("'", "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
		});
	}

	test("a session started in a subfolder has no rules, and the canary shows it", () => {
		assert.match(bash("harness-canary", join(dir, "sub")), /command not found/);
	});

	test("eval is refused in a headless session", () => {
		assert.match(call("eval", { language: "js", code: "1" }), /requires approval/);
	});

	test("a read under the user's omp folder is refused", () => {
		assert.match(call("read", { path: join(home, ".omp/agent/models.yml") }), /Restricted folder/);
	});
});
