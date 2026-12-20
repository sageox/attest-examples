#!/usr/bin/env node
// Compile the scenarios, run them, and record which runs this invocation
// produced, and the Temporal versions they ran against, so `npm run export`
// freezes exactly those runs and names those versions.
//
//   node scripts/run-tests.mjs                     # every scenario
//   node scripts/run-tests.mjs --tag @triage       # arguments go to `attest exec`
//
// Exits with the suite's exit code.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runIds } from "./run-ids.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LAST_TEST = join(ROOT, ".attest/last-test.json");
const VERSIONS = join(ROOT, ".attest/versions.json");
const FIXTURE = join(ROOT, ".temporal/run/fixture.json");
const ATTEST = join(ROOT, "node_modules/.bin/attest");

/** Runs `attest`, passing its output through, and resolves with its exit code and that output. */
function attest(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(ATTEST, args, { cwd: ROOT, stdio: ["inherit", "pipe", "pipe"] });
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
  writeFileSync(LAST_TEST, `${JSON.stringify({ runs: produced }, null, 2)}\n`);
}

/** Remembers which Temporal each run drove, read now, while that fixture is still the one up. */
function rememberVersions(produced, fixture) {
  const known = existsSync(VERSIONS) ? JSON.parse(readFileSync(VERSIONS, "utf8")) : {};
  for (const runId of produced) known[runId] = fixture.versions;
  writeFileSync(VERSIONS, `${JSON.stringify(known, null, 2)}\n`);
}

// Written before anything runs: a file left by an earlier invocation would
// have export freeze old runs if this one stops early.
record([]);

if (!existsSync(FIXTURE)) {
  console.error("test: the fixture is not up; run `npm run up` first");
  process.exit(1);
}
const fixture = JSON.parse(readFileSync(FIXTURE, "utf8"));
const extra = process.argv.slice(2);

// Every scenario seeds a namespace of its own, so scenarios may run side by
// side; `--sessions` passes through to attest unchanged.
let { code } = await attest(["compile", "--strict"]);
if (code === 0) {
  const run = await attest(["exec", ...extra]);
  code = run.code;
  const produced = runIds(run.output);
  record(produced);
  rememberVersions(produced, fixture);
}
process.exit(code);
