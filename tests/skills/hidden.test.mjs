// Run: node --test tests/skills/hidden.test.mjs
// Asks the installed omp what it lists for this repo. Skipped when omp is not on PATH.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const repo = join(import.meta.dirname, "../..");
// A scratch home, so that no user-scope skill takes a name and omp writes nothing at user scope.
const home = mkdtempSync(join(tmpdir(), "harness-home-"));
after(() => rmSync(home, { recursive: true, force: true }));

const omp = (...args) =>
	spawnSync("omp", args, { cwd: repo, encoding: "utf8", env: { PATH: process.env.PATH, HOME: home } });
const hasOmp = omp("--version").status === 0;

test("omp loads omp-adapter, implement-spec and client-first hidden, with no warning", { skip: !hasOmp && "omp is not on PATH" }, () => {
	const { skills, warnings } = JSON.parse(omp("skill", "list", "--json").stdout);
	for (const name of ["omp-adapter", "implement-spec", "client-first"]) {
		const skill = skills.find((entry) => entry.name === name);
		assert.ok(skill, `omp does not list ${name}`);
		assert.equal(skill.filePath, join(repo, ".omp/skills", name, "SKILL.md"));
		assert.equal(skill.hide, true, `${name} is in the model's list`);
		assert.deepEqual(warnings.filter(({ message }) => message.includes(`"${name}"`) || message.includes(skill.filePath)), []);
	}
});
