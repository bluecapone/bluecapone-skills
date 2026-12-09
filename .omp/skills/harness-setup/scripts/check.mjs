#!/usr/bin/env node
// The named checks of the harness. Usage: check.mjs [repo root, default the current folder].
// Prints one line per check and exits 1 when a check fails.
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { RULE_DIR, agentsSection, alwaysOnBytes, data } from "./always-on.mjs";
import { configText } from "./rules.mjs";

const root = process.argv[2] ?? ".";

const POCOCK_COPY = ".agents/skills/pocock-implement-spec/SKILL.md";
// Pinned Pocock text that our implement-spec depends on: the key that hides the copy from
// the model, and the step 4 and step 7 lines that ours replaces.
const ANCHORS = [
	"disable-model-invocation: true",
	"4. Use a fresh **implementer subagent** for each ticket",
	"calls the Skill tool with `tdd` to build the ticket",
	"7. Once all tickets are complete, call the Skill tool with `code-review` on the integration branch",
];
const TO_SPEC_COPY = ".agents/skills/to-spec/SKILL.md";
// Pinned to-spec text that our client-first overrules: step 2 asks the user about the test seams.
const TO_SPEC_ANCHORS = ["Check with the user that these seams match their expectations."];
const HARNESS_TEXT_DIRS = [".omp/agents", RULE_DIR, ".omp/skills"];

const stat = (path) => statSync(join(root, path));
const read = (path) => readFileSync(join(root, path), "utf8");
const lock = () => Object.entries(JSON.parse(read("skills-lock.json")).skills);
const record = () => JSON.parse(read(".omp/approval-record.json"));
const files = (dir) =>
	existsSync(join(root, dir))
		? readdirSync(join(root, dir), { recursive: true })
				.map((name) => join(dir, name))
				.filter((path) => stat(path).isFile())
		: [];

// Harness text is the prose a model reads: the AGENTS.md section and the Markdown files of our own folders.
const harnessText = () => [
	["AGENTS.md", agentsSection(root)],
	...HARNESS_TEXT_DIRS.flatMap(files)
		.filter((path) => path.endsWith(".md"))
		.map((path) => [path, read(path)]),
];

// A manifest may name only the dependencies of the approval record. The key is the ecosystem plus the name, with no version.
// The walk skips dot folders, which hold pinned copies and tool state, and node_modules.
// shortcut: reads package.json only; read a second manifest when a repo with the harness gets another ecosystem.
function dependency() {
	const approved = new Set(record().dependencies.map(({ ecosystem, name }) => `${ecosystem} ${name}`));
	const manifests = (dir) =>
		readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) return /^\.|^node_modules$/.test(entry.name) ? [] : manifests(path);
			return entry.name === "package.json" ? [path] : [];
		});
	return manifests("").flatMap((path) => {
		const manifest = JSON.parse(read(path));
		const names = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"].flatMap((field) =>
			Object.keys(manifest[field] ?? {}),
		);
		return [...new Set(names)]
			.filter((name) => !approved.has(`npm ${name}`))
			.map((name) => `${path} names the npm dependency ${name}, which is not in the approval record`);
	});
}

// Each check returns one line per failure.
const checks = {
	"lock-record"() {
		const approved = new Map(record().sources.flatMap((source) => source.skills.map((name) => [name, source])));
		const locked = lock();
		return [
			...locked.flatMap(([name, entry]) => {
				const source = approved.get(name);
				if (source?.source !== entry.source) return [`${name} from ${entry.source} is in the lock but not in the approval record`];
				return entry.commit === source.commit ? [] : [`${name} is locked at ${entry.commit}, the approval record has ${source.commit}`];
			}),
			...[...approved.keys()]
				.filter((name) => !locked.some(([lockedName]) => lockedName === name))
				.map((name) => `${name} is in the approval record but not in the lock`),
		];
	},
	"pstack-path": () =>
		lock()
			.filter(([, entry]) => entry.source === "cursor/plugins" && !entry.skillPath.startsWith("pstack/skills/"))
			.map(([name, entry]) => `${name} has the skillPath ${entry.skillPath}, outside pstack/skills/`),
	anchor() {
		const lacks = (path, anchors) => {
			const text = read(path);
			return anchors.filter((anchor) => !text.includes(anchor)).map((anchor) => `${path} lacks "${anchor}"`);
		};
		// A locked to-spec may live at user scope, as the router check allows, so only a project copy is read.
		// shortcut: a user-scope copy, as in the harness repo itself, is not read; read it too if a pin move slips past there.
		const toSpec = existsSync(join(root, TO_SPEC_COPY)) ? lacks(TO_SPEC_COPY, TO_SPEC_ANCHORS) : [];
		return [...lacks(POCOCK_COPY, ANCHORS), ...toSpec];
	},
	"always-on"() {
		const bytes = alwaysOnBytes(root);
		return bytes > data.alwaysOnBudgetBytes ? [`the always-on text is ${bytes} bytes, the budget is ${data.alwaysOnBudgetBytes}`] : [];
	},
	enforced: () =>
		record().hostStepsDone === true
			? []
			: harnessText()
					.filter(([, text]) => /\benforced\b/i.test(text))
					.map(([path]) => `${path} says "enforced" and the host steps are not done`),
	"absolute-path": () =>
		harnessText().flatMap(([path, text]) =>
			(text.match(/^.*\b(Source|Vault):[ \t]*[/~].*$/gm) ?? []).map((line) => `${path} holds "${line.trim()}"`),
		),
	// lstat, so that a dangling link to an old copy also counts.
	"old-path": () =>
		data.oldPaths.filter((path) => lstatSync(join(root, path), { throwIfNoEntry: false })).map((path) => `${path} exists`),
	// Every skill name of the stage table resolves, and pinned text names no missing skill outside the allowed list.
	// The stage table comes from the repo under check. The allowed list is read beside this script, so in CI it comes from the base branch.
	// A locked skill may live at user scope instead of .agents/skills, so the lock alone resolves it.
	// shortcut: a name is found only in the forms below, so a bare `control-ui` is missed; add a form when pinned text routes by a new one.
	router() {
		const name = "([a-z][a-z0-9]*(?:-[a-z0-9]+)*)";
		const forms = [
			`(?<![\\w/.:<>~\`*-])\`?/(?:[a-z]+:)?${name}\`?(?![\\w/.-])`,
			`(?:\\*\\*${name}\\*\\*|\`${name}\`)(?: principle)? skill`,
			`Skill tool with \`/?${name}\``,
			`(?:\\.\\./|skills/)${name}/SKILL\\.md`,
			`skill://${name}`,
		].map((form) => new RegExp(form, "g"));
		const allowed = JSON.parse(readFileSync(new URL("../../what-next/allowed-names.json", import.meta.url), "utf8"));
		const locked = new Set(lock().map(([skill]) => skill));
		const has = (dir, skill) => existsSync(join(root, dir, skill, "SKILL.md"));
		const pinned = (skill) => [skill, `principle-${skill}`].some((name) => locked.has(name) || has(".agents/skills", name));
		const table = JSON.parse(read(".omp/skills/what-next/stages.json")).stages.flatMap((row) => row.skills.map((skill) => skill.name));
		const named = new Map();
		for (const path of files(".agents/skills").filter((path) => path.endsWith(".md")))
			for (const form of forms)
				for (const match of read(path).matchAll(form)) named.set(match.slice(1).find(Boolean), path);
		return [
			...[...new Set(table)]
				.filter((skill) => !has(".omp/skills", skill) && !locked.has(skill))
				.map((skill) => `the stage table names ${skill}, which is not our skill and not a pinned skill in the lock`),
			...[...named]
				.filter(([skill]) => !has(".omp/skills", skill) && !pinned(skill) && !Object.hasOwn(allowed, skill))
				.map(([skill, path]) => `${path} names ${skill}, which is not installed and not in the allowed list`),
		];
	},
	dependency,
	// The rules are a pure function of the record, so a hand edit of either file shows as a difference.
	"rules-record": () =>
		read(".omp/config.yml") === configText(record()) ? [] : [".omp/config.yml differs from the rules of the approval record; the user runs approve.mjs to rewrite it"],
};

let failed = false;
for (const [name, check] of Object.entries(checks)) {
	let failures;
	try {
		failures = check();
	} catch (error) {
		failures = [error.message];
	}
	failed ||= failures.length > 0;
	console.log(failures.length ? failures.map((failure) => `FAIL ${name}: ${failure}`).join("\n") : `ok ${name}`);
}
process.exit(failed ? 1 : 0);
