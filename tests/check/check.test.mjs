// Run: node --test tests/check/check.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const here = import.meta.dirname;
const repo = join(here, "../..");
const script = join(repo, ".omp/skills/harness-setup/scripts/check.mjs");
const tmp = mkdtempSync(join(tmpdir(), "harness-check-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

// A scratch repo: the passing base tree with one fixture laid over it.
function scratch(fixture) {
	const dir = mkdtempSync(join(tmp, "repo-"));
	cpSync(join(here, "fixtures/base"), dir, { recursive: true });
	if (fixture) cpSync(join(here, "fixtures", fixture), dir, { recursive: true });
	return dir;
}

function run(root) {
	const { status, stdout } = spawnSync(process.execPath, [script, root], { encoding: "utf8" });
	const failed = [...new Set([...stdout.matchAll(/^FAIL (\S+):/gm)].map((match) => match[1]))];
	return { status, failed };
}

test("the harness branch passes", () => {
	assert.deepEqual(run(repo), { status: 0, failed: [] });
});

test("the base fixture passes", () => {
	assert.deepEqual(run(scratch()), { status: 0, failed: [] });
});

const failingCheck = {
	"unapproved-name": "lock-record",
	"lock-commit": "lock-record",
	"pstack-path": "pstack-path",
	anchor: "anchor",
	"anchor-to-spec": "anchor",
	"always-on": "always-on",
	enforced: "enforced",
	"absolute-path": "absolute-path",
	"old-path": "old-path",
	"router-table": "router",
	"router-text": "router",
	"rules-record": "rules-record",
};
for (const [fixture, check] of Object.entries(failingCheck)) {
	test(`the ${fixture} fixture fails the ${check} check and no other`, () => {
		assert.deepEqual(run(scratch(fixture)), { status: 1, failed: [check] });
	});
}

test("the word enforced passes once the host steps are done", () => {
	const dir = scratch("enforced");
	const recordPath = join(dir, ".omp/approval-record.json");
	const record = JSON.parse(readFileSync(recordPath, "utf8"));
	writeFileSync(recordPath, JSON.stringify({ ...record, hostStepsDone: true }));
	assert.deepEqual(run(dir), { status: 0, failed: [] });
});

test("a locked skill with no project folder passes the router, since it may live at user scope", () => {
	const dir = scratch();
	const stagesPath = join(dir, ".omp/skills/what-next/stages.json");
	const stages = JSON.parse(readFileSync(stagesPath, "utf8"));
	stages.stages[0].skills.push({ name: "poteto-mode" });
	writeFileSync(stagesPath, JSON.stringify(stages));
	assert.deepEqual(run(dir), { status: 0, failed: [] });
});

test("a project copy of to-spec with the seams line passes the anchor", () => {
	const dir = scratch("anchor-to-spec");
	const copy = join(dir, ".agents/skills/to-spec/SKILL.md");
	writeFileSync(copy, `${readFileSync(copy, "utf8")}\nCheck with the user that these seams match their expectations.\n`);
	assert.deepEqual(run(dir), { status: 0, failed: [] });
});
