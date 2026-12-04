// The text of .omp/config.yml, built from the approval record. approve.mjs writes it and check.mjs compares it.
// A rule is an omp `bash.patterns` entry: "*" matches any text, also none, and the first matching rule wins.
// These rules are a tripwire on the text of a `bash` call. A wrapper (`env`, `bash -c`, a variable) passes them.

const RESTRICTED_FOLDERS = ["~/.omp", "~/.agents", "~/.claude"];
const GLOBAL_FLAGS = ["-g", "--global"];
const GLOBAL_FLAG_COMMANDS = ["npm", "pnpm", "yarn", "bun", "npx", "skills"];

// Per ecosystem of a recorded dependency: the text before a version, and the install verbs of each command.
// A verb is denied only with an argument, so a bare `npm install` still restores from the manifest.
const ECOSYSTEMS = {
	npm: { version: "@", verbs: { npm: ["install", "i", "add"], pnpm: ["add", "install", "i"], yarn: ["add"], bun: ["add", "install", "i"] } },
	pypi: { version: "==", verbs: { pip: ["install"], pip3: ["install"], uv: ["add", "pip install"] } },
	cargo: { version: "@", verbs: { cargo: ["add"] } },
	go: { version: "@", verbs: { go: ["get"] } },
};
const SKILLS_VERBS = ["add", "a", "update", "upgrade", "experimental_install", "install", "i", "experimental_sync", "sync"];
// Verbs that install at user scope or that the record holds no list for. Denied with and without an argument.
const ALWAYS_DENIED = {
	omp: ["plugin install", "plugin link", "plugin upgrade", "plugin marketplace"],
	cargo: ["install"],
	go: ["install"],
	pipx: ["install"],
	uv: ["tool install"],
	yarn: ["global"],
};

// A record value goes into a pattern as it is, so a "*" or a space in it would widen an allow rule.
export const SAFE = /^[\w@.\/-]+$/;
function safe(value) {
	if (typeof value !== "string" || !SAFE.test(value)) throw new Error(`the approval record holds ${JSON.stringify(value)}, which cannot go into a rule`);
	return value;
}

const deny = (...matches) => matches.map((match) => ["deny", match]);
const allow = (...matches) => matches.map((match) => ["allow", match]);
const withAndWithoutArgument = (command) => [command, `${command} *`];

function rules(record) {
	const npxTools = (record.tools ?? []).filter((tool) => tool.version).map((tool) => `npx ${safe(tool.name)}@${safe(tool.version)}`);
	const npxSkills = npxTools.filter((runner) => runner.startsWith("npx skills@"));
	const dependencies = (record.dependencies ?? []).map(({ ecosystem, name }) => {
		if (!Object.hasOwn(ECOSYSTEMS, ecosystem)) throw new Error(`the approval record holds the ecosystem ${JSON.stringify(ecosystem)}, which has no rules`);
		return { ecosystem, name: safe(name), ...ECOSYSTEMS[ecosystem] };
	});
	const installs = (verbsByCommand) => Object.entries(verbsByCommand).flatMap(([command, verbs]) => verbs.map((verb) => `${command} ${verb}`));

	return [
		// The probe that these rules loaded: omp refuses `harness-canary`, a shell without the rules says "command not found".
		...deny("harness-canary*"),
		// Only the user approves. With no argument the command rewrites this file and changes no approval, so that form passes.
		...deny("node *approve.mjs *"),
		...deny(...GLOBAL_FLAG_COMMANDS.flatMap((command) => GLOBAL_FLAGS.flatMap((flag) => [`${command} ${flag}*`, `${command} * ${flag}*`]))),

		// The allow lines of the record. One add per source at its commit, bare or in single quotes, with a list of names after it.
		...allow(
			...npxSkills.flatMap((runner) =>
				record.sources.flatMap(({ source, commit }) => ["", "'"].map((quote) => `${runner} add ${quote}${safe(source)}*${safe(commit)}${quote} *`)),
			),
			...dependencies.flatMap(({ ecosystem, name, version, verbs }) => [
				...installs(verbs).flatMap((install) => [`${install} ${name}`, `${install} ${name}${version}*`]),
				...(ecosystem === "npm" ? [`npx ${name}`, `npx ${name} *`, `npx ${name}@*`] : []),
			]),
		),
		...deny(...["skills", ...npxSkills].flatMap((runner) => SKILLS_VERBS.flatMap((verb) => withAndWithoutArgument(`${runner} ${verb}`)))),
		...deny(...installs(ALWAYS_DENIED).flatMap(withAndWithoutArgument)),
		...deny(...Object.values(ECOSYSTEMS).flatMap(({ verbs }) => installs(verbs).map((install) => `${install} *`))),
		...allow(...npxTools.flatMap(withAndWithoutArgument)),
		...deny("npx *"),
	];
}

export function configText(record) {
	return [
		"# Written by .omp/skills/harness-setup/scripts/approve.mjs from .omp/approval-record.json.",
		"# Do not edit: the check script fails when this file and the record differ.",
		"tools:",
		"   approval:",
		// `bash.patterns` do not cover a shell started through `eval`. A headless subagent cannot answer a prompt, so there this refuses.
		"      eval: prompt",
		"   restrictedFolders:",
		...RESTRICTED_FOLDERS.map((folder) => `      - ${JSON.stringify(folder)}`),
		"bash:",
		"   patterns:",
		...rules(record).flatMap(([approval, match]) => [`      - match: ${JSON.stringify(match)}`, `        approval: ${approval}`]),
		"",
	].join("\n");
}
