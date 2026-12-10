#!/usr/bin/env node
// Checks every .feature file against the corpus conventions Attest itself does
// not enforce: one fixture Given first, an outcome (Then) last, one intent tag,
// no UI mechanics in the wording. Exit 1 lists every problem.
//
//   node scripts/check-features.mjs [dir]   # default acceptance/features
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root =
	process.argv[2] ??
	new URL("../acceptance/features/", import.meta.url).pathname;

const FIXTURE_GIVENS = [
	"is visiting a Dokploy that nobody has set up yet",
	"has just installed Dokploy",
	"is signed in to a Dokploy with a demo project",
	"is signed in as a member without admin rights",
];
// Words that describe how the UI is built rather than what the user wants.
const MECHANICS =
	/\b(click|clicks|button|selector|css|xpath|div|tRPC|trpc|endpoint|data-testid)\b|#[a-z][\w-]*\b/i;

function files(dir) {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return files(path);
		return name.endsWith(".feature") ? [path] : [];
	});
}

function scenarios(text) {
	const lines = text.split("\n");
	const found = [];
	let tags = [];
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i].trim();
		if (line.startsWith("@")) tags.push(...line.split(/\s+/));
		else if (/^Scenario( Outline)?:/.test(line)) {
			const steps = [];
			let j = i + 1;
			while (
				j < lines.length &&
				!/^\s*(@|Scenario|Rule:|Feature:)/.test(lines[j])
			) {
				const step = lines[j].trim();
				if (/^(Given|When|Then|And|But)\b/.test(step)) steps.push(step);
				j++;
			}
			found.push({
				name: line.replace(/^Scenario( Outline)?:\s*/, ""),
				line: i + 1,
				tags,
				steps,
			});
			tags = [];
		} else if (line !== "" && !line.startsWith("#")) tags = [];
	}
	return found;
}

const problems = [];
const intents = new Map();
let count = 0;
for (const file of files(root)) {
	const where = relative(process.cwd(), file);
	const intentsFile = file.endsWith(".intents.feature");
	for (const s of scenarios(readFileSync(file, "utf8"))) {
		count++;
		const at = `${where}:${s.line} "${s.name}"`;
		const intent = s.tags.filter((tag) => tag.startsWith("@intent-"));
		if (intent.length !== 1)
			problems.push(
				`${at}: needs exactly one @intent- tag, has ${intent.length}`,
			);
		else if (intents.has(intent[0]))
			problems.push(
				`${at}: ${intent[0]} is also used at ${intents.get(intent[0])}`,
			);
		else intents.set(intent[0], at);
		if (intentsFile && !s.tags.includes("@pending"))
			problems.push(
				`${at}: intent scenarios (*.intents.feature) stay @pending`,
			);
		const first = s.steps[0] ?? "";
		if (
			!first.startsWith("Given ") ||
			!FIXTURE_GIVENS.some((phrase) => first.endsWith(phrase))
		) {
			problems.push(
				`${at}: the first step must be one of the fixture Givens, not "${first}"`,
			);
		}
		if (!s.steps.some((step) => step.startsWith("Then ")))
			problems.push(`${at}: has no Then`);
		for (const step of s.steps) {
			if (MECHANICS.test(step.replace(/"[^"]*"/g, '""')))
				problems.push(`${at}: describes UI mechanics: ${step}`);
		}
	}
}

if (problems.length > 0) {
	console.error(problems.join("\n"));
	console.error(
		`check-features: ${problems.length} problem(s) in ${count} scenarios`,
	);
	process.exit(1);
}
console.log(`check-features: ${count} scenarios ok`);
