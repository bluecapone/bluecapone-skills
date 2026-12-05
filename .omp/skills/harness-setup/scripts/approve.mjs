#!/usr/bin/env node
// The approve command, the one writer of .omp/approval-record.json. The user runs it in the repo root; an agent proposes the line.
// With no argument it rewrites .omp/config.yml from the record and changes no approval.
import { readFileSync, writeFileSync } from "node:fs";
import { SAFE, configText } from "./rules.mjs";

const RECORD = ".omp/approval-record.json";
const CONFIG = ".omp/config.yml";
const USAGE = {
	source: "source <source> <commit> [tag label]",
	skill: "skill <source> <name>",
	dependency: "dependency <ecosystem> <name>",
	tool: "tool <name> [version]",
	"host-steps": "host-steps",
};

const [kind, ...args] = process.argv.slice(2);
const record = JSON.parse(readFileSync(RECORD, "utf8"));
const approvedSource = (source) => record.sources.find((entry) => entry.source === source);

const approve = {
	// A new source, or a new commit of an approved one. The skill names stay.
	source(source, commit, tagLabel = null) {
		const entry = approvedSource(source);
		if (entry) Object.assign(entry, { commit, tagLabel });
		else record.sources.push({ source, commit, tagLabel, skills: [] });
	},
	skill(source, name) {
		const entry = approvedSource(source);
		if (!entry) throw new Error(`${source} is not an approved source. Approve it first: approve.mjs source ${source} <commit>`);
		entry.skills = [...new Set([...entry.skills, name])].sort();
	},
	dependency(ecosystem, name) {
		record.dependencies ??= [];
		if (!record.dependencies.some((entry) => entry.ecosystem === ecosystem && entry.name === name)) record.dependencies.push({ ecosystem, name });
	},
	// A tool with a version runs as `npx <name>@<version>`. A second approval sets the version.
	tool(name, version) {
		record.tools = [...(record.tools ?? []).filter((entry) => entry.name !== name), version === undefined ? { name } : { name, version }];
	},
	"host-steps"() {
		record.hostStepsDone = true;
	},
};

try {
	if (kind !== undefined) {
		const usage = Object.hasOwn(USAGE, kind) ? USAGE[kind] : undefined;
		const required = usage?.match(/</g)?.length ?? 0;
		const optional = usage?.match(/\[/g)?.length ?? 0;
		if (!usage || args.length < required || args.length > required + optional) {
			throw new Error(`usage: approve.mjs [${Object.values(USAGE).join(" | ")}]`);
		}
		const unsafe = args.find((arg) => !SAFE.test(arg));
		if (unsafe !== undefined) throw new Error(`${JSON.stringify(unsafe)} holds a character outside letters, digits and _ @ . / -`);
		approve[kind](...args);
	}
	// Built before the first write: a record that cannot become rules leaves both files as they are.
	const config = configText(record);
	if (kind !== undefined) {
		writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`);
		console.log(`approved: ${[kind, ...args].join(" ")}`);
	}
	writeFileSync(CONFIG, config);
	console.log(`wrote ${CONFIG} from ${RECORD}`);
} catch (error) {
	console.error(error.message);
	process.exit(1);
}
