// Stands for `npx skills@<version> add <owner>/<repo>[/<subpath>]#<commit> --skill <name>... [--rename <name>] -a pi -y`, with no network.
// It installs into the current folder from the local git repo $UPSTREAM/<owner>/<repo>: one SKILL.md per name and one lock entry.
// As the real CLI, it takes the first SKILL.md of that name under the subpath, so a source with generated copies
// sorted before the real ones (cursor/plugins has harness/) gets the wrong skillPath without the subpath.
// A name that the source lacks at the commit is skipped with no error, so the caller has to count what it got.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const LOCK = "skills-lock.json";
const [tool, verb, spec, ...flags] = process.argv.slice(2);
if (!/^skills@\d/.test(tool ?? "") || verb !== "add" || !spec?.includes("#")) {
	console.error(`fake npx: no stand-in for ${process.argv.slice(2).join(" ")}`);
	process.exit(1);
}
const [repoPath, commit] = spec.split("#");
const [owner, repoName, ...subpath] = repoPath.split("/");
const source = `${owner}/${repoName}`;
const git = (...args) => execFileSync("git", ["-C", join(process.env.UPSTREAM, source), ...args], { encoding: "utf8" });
const names = flags.flatMap((flag, i) => (flag === "--skill" ? [flags[i + 1]] : []));
const rename = flags.includes("--rename") ? flags[flags.indexOf("--rename") + 1] : undefined;

const lock = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, "utf8")) : { version: 2, skills: {} };
const paths = git("ls-tree", "-r", "--name-only", commit, "--", subpath.join("/") || ".")
	.split("\n")
	.filter((path) => basename(path) === "SKILL.md");
for (const name of names) {
	const skillPath = paths.find((path) => basename(dirname(path)) === name);
	if (!skillPath) continue;
	const installed = rename ?? name;
	const text = git("show", `${commit}:${skillPath}`).replace(/^name: .*$/m, `name: ${installed}`);
	const dir = join(".agents/skills", installed);
	rmSync(dir, { recursive: true, force: true });
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, "SKILL.md"), text);
	lock.skills[installed] = {
		source,
		ref: commit,
		commit,
		sourceType: "github",
		skillPath,
		computedHash: createHash("sha256").update(text).digest("hex"),
		...(rename && { skillName: name }),
	};
}
lock.skills = Object.fromEntries(Object.entries(lock.skills).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(LOCK, `${JSON.stringify(lock, null, 2)}\n`);
