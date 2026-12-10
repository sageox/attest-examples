#!/usr/bin/env node
// Compile the scenarios, run them, and record which runs this invocation
// produced, and the Wasteland revision they ran against, so `npm run export`
// freezes exactly those runs and names that revision.
//
//   node scripts/run-tests.mjs                     # all ten scenarios
//   node scripts/run-tests.mjs --tag @control      # arguments go to `attest exec`
//
// Exits with the suite's exit code.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runIds } from "./run-ids.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LAST_TEST = join(ROOT, ".attest/last-test.json");
const REVISIONS = join(ROOT, ".attest/revisions.json");
const FIXTURE = join(ROOT, ".gastown/run/fixture.json");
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

/** Remembers which Wasteland each run drove, read now, while that fixture is still the one up. */
function rememberRevision(produced, fixture) {
  const known = existsSync(REVISIONS) ? JSON.parse(readFileSync(REVISIONS, "utf8")) : {};
  for (const runId of produced) known[runId] = { revision: fixture.revision, source: fixture.source };
  writeFileSync(REVISIONS, `${JSON.stringify(known, null, 2)}\n`);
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

let { code } = await attest(["compile", "--strict"]);
if (code === 0) {
  // One fixture serves every scenario, and each scenario starts by resetting
  // it, so scenarios run one at a time.
  const sessions = extra.some((arg) => arg.startsWith("--sessions")) ? [] : ["--sessions", "1"];
  const run = await attest(["exec", ...sessions, ...extra]);
  code = run.code;
  const produced = runIds(run.output);
  record(produced);
  rememberRevision(produced, fixture);
}
process.exit(code);
