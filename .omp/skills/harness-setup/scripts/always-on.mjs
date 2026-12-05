// The always-on text of the harness: the rule files and the harness section of AGENTS.md.
// check.mjs measures it and setup.mjs writes the section and prints the measure.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const data = JSON.parse(readFileSync(new URL("check-data.json", import.meta.url), "utf8"));
export const RULE_DIR = ".omp/rules";

// The lines of a section, as [start, end): from its heading to the next heading of the same or a higher level.
// shortcut: a "#" line inside a code fence also ends the section; skip fences when a harness section holds one.
export function sectionRange(lines, heading) {
	const start = lines.indexOf(heading);
	if (start < 0) return null;
	const nextHeading = new RegExp(`^#{1,${heading.match(/^#+/)[0].length}} `);
	const end = lines.findIndex((line, i) => i > start && nextHeading.test(line));
	return [start, end < 0 ? lines.length : end];
}

export function agentsSection(root) {
	const lines = readFileSync(join(root, "AGENTS.md"), "utf8").split("\n");
	const range = sectionRange(lines, data.agentsHeading);
	if (!range) throw new Error(`AGENTS.md has no "${data.agentsHeading}" section`);
	return lines.slice(...range).join("\n");
}

export function alwaysOnBytes(root) {
	const dir = join(root, RULE_DIR);
	const rules = existsSync(dir) ? readdirSync(dir, { recursive: true }).map((name) => statSync(join(dir, name))) : [];
	return rules.filter((stat) => stat.isFile()).reduce((sum, stat) => sum + stat.size, Buffer.byteLength(agentsSection(root)));
}
