#!/usr/bin/env node
// Compile the scenarios, run them, and record which runs this invocation
// produced so `pnpm run export` freezes exactly those.
//
//   node scripts/run-tests.mjs                      # every runnable scenario
//   node scripts/run-tests.mjs --tag @regression    # arguments go to `attest exec`
//
// Exits with the suite's exit code.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { project } from "./project.mjs";
import { runIds } from "./run-ids.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const E2E = join(ROOT, "e2e");
const LAST_TEST = join(ROOT, ".attest/last-test.json");
const ATTEST = join(E2E, "node_modules/.bin/attest");

/** Runs `attest`, passing its output through, and resolves with its exit code and that output. */
function attest(args) {
	return new Promise((resolve, reject) => {
		const child = spawn(ATTEST, args, {
			cwd: E2E,
			stdio: ["inherit", "pipe", "pipe"],
			env: {
				...process.env,
				DOKPLOY_PROJECT: project,
				// Every shipped scenario is deterministic and spends no tokens, but
				// Attest refuses a browser run without a model key, so any value works.
				ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || "unused",
			},
		});
		let output = "";
		for (const [stream, sink] of [
			[child.stdout, process.stdout],
			[child.stderr, process.stderr],
		]) {
			stream.setEncoding("utf8");
			stream.on("data", (chunk) => {
				output += chunk;
				sink.write(chunk);
			});
		}
		child.on("error", reject);
		// A run stopped by a signal has no code; it is still a failure.
		child.on("close", (code) => resolve({ code: code ?? 1, output }));
	});
}

function record(produced) {
	mkdirSync(join(ROOT, ".attest"), { recursive: true });
	writeFileSync(
		LAST_TEST,
		`${JSON.stringify({ runs: produced }, null, "\t")}\n`,
	);
}

const extra = process.argv.slice(2);
// Written before anything runs: a file left by an earlier invocation would
// have export freeze old runs if this one stops early.
record([]);

let { code } = await attest(["compile", "--app", ".", "--strict"]);
if (code === 0) {
	// A scenario with two personas needs two sessions at once, so 2 is the
	// lowest default that can start every scenario.
	const sessions = extra.some((arg) => arg.startsWith("--sessions"))
		? []
		: ["--sessions", "2"];
	const run = await attest(["exec", "--app", ".", ...sessions, ...extra]);
	code = run.code;
	record(runIds(run.output));
}
process.exit(code);
