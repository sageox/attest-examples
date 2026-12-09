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
appendFileSync(process.env.CALL_LOG, JSON.stringify({ tool: "script", script, args }) + "\\n");
const behavior = existsSync("behavior.json") ? JSON.parse(readFileSync("behavior.json", "utf8")) : {};
const mine = behavior[script] ?? {};
if (script === "test" && mine.truncated) {
  mkdirSync(".attest", { recursive: true });
  writeFileSync(".attest/last-test.json", '{"runs": ["run_');
}
if (script === "test" && mine.runs) {
  mkdirSync(".attest", { recursive: true });
  writeFileSync(".attest/last-test.json", JSON.stringify({ runs: mine.runs }));
}
if (script === "export") {
  const { runs } = JSON.parse(readFileSync(".attest/last-test.json", "utf8"));
  for (const run of runs) console.log(join(process.cwd(), ".attest", "exports", run));
}
process.exit(mine.exit ?? 0);
`;

const FAKE_OX = `#!/usr/bin/env node
const { appendFileSync } = require("node:fs");
const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log("Flags\\n  --from string\\n  --out string" + (process.env.FAKE_OX_HAS_REPO === "0" ? "" : "\\n  --repo string"));
  process.exit(0);
}
appendFileSync(process.env.CALL_LOG, JSON.stringify({ tool: "ox", args }) + "\\n");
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
