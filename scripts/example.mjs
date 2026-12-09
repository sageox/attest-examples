#!/usr/bin/env node
// Thin dispatcher: maps `./example <name> <command>` onto the package scripts
// every example directory provides (see CONTRIBUTING.md). It holds no test
// logic, so an example copied out of this repository still runs on its own.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The scripts every example's package.json must define. */
export const SCRIPTS = ["up", "down", "check", "test", "export"];
const COMMANDS = ["install", ...SCRIPTS, "publish", "all"];

const USAGE = `Usage:
  ./example list [--markdown]        show the examples and their SageOx teams
  ./example <name> install           install the example's dependencies
  ./example <name> up                start the fixture
  ./example <name> down              remove the fixture
  ./example <name> check             static checks, no fixture needed
  ./example <name> test [args...]    run the scenarios; args go to the suite
  ./example <name> export            freeze the runs of the last test
  ./example <name> publish           export, then upload each run to the team
  ./example <name> all [args...]     up, test, publish, down

publish makes the report public on the example's SageOx team. It needs an ox
CLI with \`ox attest publish --repo\`, signed in as an admin of that team.`;

class Failure extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

/** ATTEST_EXAMPLES_ROOT lets the tests point the runner at a temporary tree. */
export function repoRoot() {
  return resolve(
    process.env.ATTEST_EXAMPLES_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), ".."),
  );
}

export function loadMapping(root) {
  return JSON.parse(readFileSync(join(root, "examples.json"), "utf8"));
}

/** `packageManager: "pnpm@…"` selects pnpm; anything else falls back to npm. */
export function detectPackageManager(pkg) {
  return typeof pkg.packageManager === "string" && pkg.packageManager.startsWith("pnpm@")
    ? "pnpm"
    : "npm";
}

export function markdownTable(mapping) {
  const names = Object.keys(mapping).sort();
  if (names.length === 0) return "_No examples yet._";
  const rows = names.map((name) => {
    const { tests, sageox_team } = mapping[name];
    return `| [\`${name}\`](${name}/) | [${tests}](https://github.com/${tests}) | [${sageox_team.replace("https://", "")}](${sageox_team}) | \`./example ${name} all\` |`;
  });
  return ["| Example | Tests | Reports | Run |", "|---|---|---|---|", ...rows].join("\n");
}

function textTable(mapping) {
  const rows = [
    ["NAME", "TESTS", "TEAM"],
    ...Object.keys(mapping)
      .sort()
      .map((name) => [name, mapping[name].tests, mapping[name].sageox_team]),
  ];
  const widths = [0, 1].map((i) => Math.max(...rows.map((row) => row[i].length)));
  return rows
    .map((row) => `${row[0].padEnd(widths[0])}  ${row[1].padEnd(widths[1])}  ${row[2]}`)
    .join("\n");
}

function readPackage(dir) {
  return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
}

function spawn(command, args, options) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  if (result.error) throw new Failure(`cannot run ${command}: ${result.error.message}`);
  // A null status means a signal ended the child; report that as a failure.
  return { code: result.status ?? 1, stdout: result.stdout ?? "" };
}

function runScript(dir, script, args = [], { capture = false } = {}) {
  const pm = detectPackageManager(readPackage(dir));
  const argv = [
    "run",
    // Without --silent the package manager prints a banner on stdout, which
    // would be read as export directories.
    ...(capture ? ["--silent"] : []),
    script,
    // npm needs `--` to forward arguments; pnpm would forward the `--` itself.
    ...(pm === "npm" && args.length > 0 ? ["--"] : []),
    ...args,
  ];
  return spawn(pm, argv, { cwd: dir, stdio: ["inherit", capture ? "pipe" : "inherit", "inherit"] });
}

function install(dir) {
  const pm = detectPackageManager(readPackage(dir));
  const argv = pm === "pnpm" ? ["install", "--frozen-lockfile"] : ["ci"];
  return spawn(pm, argv, { cwd: dir, stdio: "inherit" }).code;
}

const lastTestFile = (dir) => join(dir, ".attest", "last-test.json");

/** Run IDs the last `test` recorded; empty when it never wrote the file. */
function lastRuns(dir) {
  const file = lastTestFile(dir);
  if (!existsSync(file)) return [];
  let runs;
  try {
    runs = JSON.parse(readFileSync(file, "utf8")).runs;
  } catch {
    // A suite killed while writing leaves truncated JSON; fall through.
  }
  // Each ID becomes a directory name under .attest/publications.
  if (!Array.isArray(runs) || runs.some((id) => !/^run_[A-Za-z0-9_-]+$/.test(String(id))))
    throw new Failure(`${file} must be {"runs": ["run_…", …]}`);
  return runs;
}

function publish(entry, dir) {
  let help;
  try {
    help = spawn("ox", ["attest", "publish", "--help"], { stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    throw new Failure("publish needs the ox CLI on PATH, and it was not found");
  }
  // Without --repo, ox would publish to whichever team this checkout is
  // registered with, not the example's own team.
  if (!help.stdout.includes("--repo"))
    throw new Failure(
      "this ox has no `ox attest publish --repo`; an ox release with --repo is required",
    );

  const runs = lastRuns(dir);
  if (runs.length === 0)
    throw new Failure("no runs recorded in .attest/last-test.json; run `test` first");
  const exported = runScript(dir, "export", [], { capture: true });
  if (exported.code !== 0) return exported.code;
  const exportDirs = exported.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  // `export` prints one directory per recorded run, in order; that position is
  // the only link between a directory and its run ID.
  if (exportDirs.length !== runs.length || exportDirs.some((line) => !isAbsolute(line)))
    throw new Failure(
      `export must print one absolute directory per run (${runs.length} runs, got ${exportDirs.length} lines)`,
    );

  for (const [i, run] of runs.entries()) {
    const out = join(dir, ".attest", "publications", run);
    const args = ["attest", "publish", "--from", exportDirs[i], "--out", out];
    const { code } = spawn("ox", [...args, "--repo", entry.sageox_repo_id], { stdio: "inherit" });
    if (code !== 0) return code;
    console.log(`Published ${run} to ${entry.sageox_team}`);
  }
  return 0;
}

/** Turns a Failure into an exit code so `all` can still reach `down`. */
function attempt(step) {
  try {
    return step();
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    console.error(`example: ${error.message}`);
    return error.code;
  }
}

function all(entry, dir, args) {
  // A file left by an earlier invocation would republish old runs if this
  // `test` died before writing its own.
  rmSync(lastTestFile(dir), { force: true });
  let code = 1;
  try {
    code = attempt(() => runScript(dir, "up").code);
    if (code === 0) {
      code = attempt(() => runScript(dir, "test", args).code);
      // Publish on a failing suite too: a red report is a valid report. Only a
      // suite that finished no run has nothing to publish.
      const published = attempt(() => (lastRuns(dir).length > 0 ? publish(entry, dir) : 0));
      code ||= published;
    }
  } finally {
    // In `finally` so that an unexpected error cannot leave the fixture up.
    const down = attempt(() => runScript(dir, "down").code);
    code ||= down;
  }
  return code;
}

export function main(argv) {
  const [first, command, ...args] = argv;
  if (first === undefined || first === "help" || first === "--help" || first === "-h") {
    console.log(USAGE);
    return first === undefined ? 2 : 0;
  }
  const root = repoRoot();
  const mapping = loadMapping(root);
  if (first === "list") {
    console.log(command === "--markdown" ? markdownTable(mapping) : textTable(mapping));
    return 0;
  }
  const names = Object.keys(mapping).sort();
  if (!Object.hasOwn(mapping, first))
    throw new Failure(
      `unknown example "${first}". Examples: ${names.join(", ") || "(none yet)"}`,
      2,
    );
  if (!COMMANDS.includes(command))
    throw new Failure(
      `unknown command "${command ?? ""}". Commands: ${COMMANDS.join(", ")}`,
      2,
    );
  const entry = mapping[first];
  const dir = join(root, first);
  if (command === "install") return install(dir);
  if (command === "publish") return publish(entry, dir);
  if (command === "all") return all(entry, dir, args);
  return runScript(dir, command, args).code;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof Failure)) throw error;
    console.error(`example: ${error.message}`);
    process.exitCode = error.code;
  }
}
