// A throwaway repository root with one fake example and a fake `ox`, both of
// which append what they were asked to do to a single ordered call log.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_ID = "repo_01234567-89ab-7cde-8f01-23456789abcd";
export const ENTRY = {
  tests: "example-org/example-app",
  sageox_team: "https://sageox.ai/team/example-app",
  sageox_repo_id: REPO_ID,
};

// Stands in for all five package scripts. `behavior.json` sets, per script,
// the exit code and the run IDs `test` records (or a cut-off record).
const FIXTURE = `
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [script, ...args] = process.argv.slice(2);
appendFileSync(process.env.CALL_LOG, JSON.stringify({ tool: "script", script, args, invocation: process.env.ATTEST_EXAMPLE_INVOCATION }) + "\\n");
const behavior = existsSync("behavior.json") ? JSON.parse(readFileSync("behavior.json", "utf8")) : {};
const mine = behavior[script] ?? {};
if (mine.interrupt) {
  process.kill(Number(readFileSync(".attest/example.lock", "utf8")), "SIGTERM");
  await new Promise(resolve => setTimeout(resolve, 3000));
}
if (script === "test" && mine.truncated) {
  mkdirSync(".attest", { recursive: true });
  writeFileSync(".attest/last-test.json", '{"runs": ["run_');
}
if (script === "test" && mine.runs) {
  mkdirSync(".attest", { recursive: true });
  writeFileSync(".attest/last-test.json", JSON.stringify({ runs: mine.runs }));
  for (const id of mine.runs) {
    const path = join(".attest", "runs", id);
    mkdirSync(path, {recursive: true});
    const key = id + "-case";
    const outcome = mine.exit ? "failed" : "passed";
    writeFileSync(join(path, "run-report.json"), JSON.stringify({
      runId: id, finalizeStatus: outcome,
      scenarios: [{ scenarioInstanceId: key, report: {outcome} }],
    }));
    const scenarios = [{
      kind: "scenario", scenarioInstanceId: key, rows: [], tags: {merged: []}, status: {kind: "compiled"},
    }];
    if (mine.incomplete) scenarios.push({...scenarios[0], scenarioInstanceId: key + "-missing"});
    writeFileSync(join(path, "corpus-snapshot.json"), JSON.stringify({
      runId: id, corpusHash: "frozen", features: [{scenarios}]
    }));
  }
}
if (script === "export") {
  const { runs } = JSON.parse(readFileSync(".attest/last-test.json", "utf8"));
  for (const run of runs) {
    const path = join(process.cwd(), ".attest", "exports", run);
    mkdirSync(join(path,"report","scenarios"), {recursive:true});
    const page = "report/scenarios/" + run + "-case.html";
    writeFileSync(join(path,page), "evidence");
    writeFileSync(join(path,"run.json"),JSON.stringify({
      source_run_id: mine.wrongId || run, extensions: {"attest.corpus_hash":"frozen"},
      outcomes: [{status:behavior.test?.exit ? "failed":"passed", evidence_entrypoint:page}]
    }));
    console.log(path);
  }
}
process.exit(mine.exit ?? 0);
`;

const FAKE_OX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log("Flags\\n  --json bool\\n  --timeout duration\\n  --from string\\n  --out string" + (process.env.FAKE_OX_HAS_REPO === "0" ? "" : "\\n  --repo string"));
  process.exit(0);
}
if (args[0] === "status") {
  console.log(JSON.stringify({auth:{authenticated: !process.env.LOGGED_OUT, endpoint:process.env.OX_HOST || "sageox.ai"}}));
  process.exit(0);
}
if (process.cwd() !== process.env.ATTEST_EXAMPLES_ROOT) process.exit(9);
appendFileSync(process.env.CALL_LOG, JSON.stringify({ tool: "ox", args }) + "\\n");
const run = require("node:path").basename(args[args.indexOf("--out") + 1]);
if (run === process.env.TIMEOUT_RUN) {
  console.error("Attest publication did not finish within 10m");
  process.exit(1);
}
if (process.env.DENY_UPLOAD) {
  console.error("attest API 403 public_team_publish_requires_admin: private server detail");
  process.exit(1);
}
const status = process.env.PUBLISH_STATUS || "published";
console.log(JSON.stringify({status, url:"https://sageox.ai/reports/" + run}));
if (status === "rejected") process.exit(3);
`;

/** Creates the root. `packageJson` overrides fields of the example's package.json. */
export function makeRoot({ mapping = { demo: ENTRY }, behavior = {}, packageJson = {} } = {}) {
  // Resolved, because the fixture reports paths from its real working directory.
  const root = realpathSync(mkdtempSync(join(tmpdir(), "attest-examples-")));
  writeFileSync(join(root, "examples.json"), JSON.stringify(mapping));
  const dir = join(root, "demo");
  mkdirSync(dir);
  const script = (name) => [name, `node fixture.mjs ${name}`];
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({
      name: "demo",
      private: true,
      scripts: Object.fromEntries(["up", "down", "check", "test", "export"].map(script)),
      ...packageJson,
    }),
  );
  writeFileSync(join(dir, "fixture.mjs"), FIXTURE);
  writeFileSync(join(dir, "behavior.json"), JSON.stringify(behavior));
  mkdirSync(join(root, "bin"));
  writeFileSync(join(root, "bin", "ox"), FAKE_OX);
  chmodSync(join(root, "bin", "ox"), 0o755);
  return { root, dir, log: join(root, "calls.jsonl") };
}

export function runExample({ root, log }, args, env = {}) {
  return spawnSync(process.execPath, [join(repo, "scripts", "example.mjs"), ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      ATTEST_EXCLUDE_TAGS: "", ATTEST_EXCLUDE_SIDECARS: "", SAGEOX_ENDPOINT: "",
      ATTEST_EXAMPLES_ROOT: root,
      CALL_LOG: log,
      PATH: `${join(root, "bin")}${delimiter}${process.env.PATH}`,
      ...env,
    },
  });
}

export function calls({ log }) {
  if (!existsSync(log)) return [];
  return readFileSync(log, "utf8").trim().split("\n").map((line) => JSON.parse(line));
}

/** The call log as short labels, to assert order. */
export function order(fixture) {
  return calls(fixture).map((call) => (call.tool === "ox" ? "ox publish" : call.script));
}
