#!/usr/bin/env node
// Compile the scenarios, run them, and record which runs this invocation
// produced so `pnpm run export` freezes exactly those.
//
//   node scripts/run-tests.mjs                      # every runnable scenario
//   node scripts/run-tests.mjs --tag @regression    # arguments go to `attest exec`
//
// Exits with the suite's exit code.
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readdirSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const E2E = join(ROOT, "e2e");
const RUNS_ROOT = join(E2E, ".attest/runs");
const LAST_TEST = join(ROOT, ".attest/last-test.json");
const ATTEST = join(E2E, "node_modules/.bin/attest");

// Oldest first, so the recorded IDs are in the order the runs started.
function runs() {
	if (!existsSync(RUNS_ROOT)) return [];
	return readdirSync(RUNS_ROOT)
		.filter((name) => name.startsWith("run_"))
		.map((name) => ({
			name,
			born: statSync(join(RUNS_ROOT, name)).birthtimeMs,
		}))
		.sort((a, b) => a.born - b.born || a.name.localeCompare(b.name))
		.map((run) => run.name);
}

function attest(args) {
	const result = spawnSync(ATTEST, args, {
		cwd: E2E,
		stdio: "inherit",
		env: {
			...process.env,
			// Every shipped scenario is deterministic and spends no tokens, but
			// Attest refuses a browser run without a model key, so any value works.
			ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || "unused",
		},
	});
	if (result.error) throw result.error;
	// A run stopped by a signal has no status; it is still a failure.
	return result.status ?? 1;
}

function record(produced) {
	mkdirSync(join(ROOT, ".attest"), { recursive: true });
	writeFileSync(
		LAST_TEST,
		`${JSON.stringify({ runs: produced }, null, "\t")}\n`,
	);
}

const extra = process.argv.slice(2);
const before = new Set(runs());
// Written before anything runs: a file left by an earlier invocation would
// have export freeze old runs if this one stops early.
record([]);

let code = attest(["compile", "--app", ".", "--strict"]);
if (code === 0) {
	// A scenario with two personas needs two sessions at once, so 2 is the
	// lowest default that can start every scenario.
	const sessions = extra.some((arg) => arg.startsWith("--sessions"))
		? []
		: ["--sessions", "2"];
	code = attest(["exec", "--app", ".", ...sessions, ...extra]);
}
record(runs().filter((name) => !before.has(name)));
process.exit(code);
