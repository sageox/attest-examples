#!/usr/bin/env node
// Thin dispatcher: maps `./example <name> <command>` onto the package scripts
// every example directory provides (see CONTRIBUTING.md). It holds no test
// logic, so an example copied out of this repository still runs on its own.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { mappingErrors } from "./mapping.mjs";
import { existingRuns } from "./evidence.mjs";
import { freeze, preflight, publish } from "./publish.mjs";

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
  ./example <name> publish           publish the last test publicly
  ./example <name> all [args...]     up, test, export, down, publish publicly

all and publish make reports public on the example's SageOx team. Use ox
0.29.0+ with \`ox attest publish --repo\`, signed in as an admin of that team.`;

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
  return ["| Example | Tests | Reports | Run and publish publicly |", "|---|---|---|---|", ...rows].join("\n");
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

let interrupted = 0;
let active;

function interrupt(signal) {
  interrupted = signal === "SIGINT" ? 130 : 143;
  if (active) {
    try { process.kill(-active.pid, signal); } catch { /* already exited */ }
  }
}

// Give managed scripts a process group so the parent can wait for cancellation
// before teardown. A second interrupt must not interrupt teardown itself.
function execute(command, args, cwd, capture = false, cleanup = false) {
  return new Promise((resolve) => {
    if (interrupted && !cleanup) return resolve({ code: interrupted, stdout: "", stderr: "" });
    const child = spawn(command, args, {
      cwd, detached: true,
      stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    });
    if (!cleanup) active = child;
    let stdout = "", stderr = "";
    child.stdout?.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
    child.stderr?.setEncoding("utf8").on("data", (chunk) => { stderr += chunk; });
    child.on("error", () => console.error(`Cannot run ${command}`));
    child.on("close", (code) => {
      active = undefined;
      resolve({ code: code === null || code < 0 ? 1 : code, stdout, stderr });
    });
  });
}

function runScript(dir, script, args = [], capture = false, cleanup = false) {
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
  return execute(pm, argv, dir, capture, cleanup);
}

function install(dir) {
  const pm = detectPackageManager(readPackage(dir));
  const argv = pm === "pnpm" ? ["install", "--frozen-lockfile"] : ["ci"];
  return execute(pm, argv, dir);
}

// Wasteland and Temporal UI support their own checkpoint because they pin a
// newer Attest browser image than the other examples. Respect explicitly
// named builds.
export function wastelandCheckpoint(version, images, override) {
  const pinned = `attest-base-${version.replaceAll(".", "-")}`;
  return override || (images.has(pinned) ? pinned : "attest-base");
}

function checkSetup(name, dir, full) {
  const excluded = ["ATTEST_EXCLUDE_TAGS", "ATTEST_EXCLUDE_SIDECARS"].filter((key) => process.env[key]);
  if (excluded.length) {
    console.error(`Active exclusions: ${excluded.join(", ")}`);
    if (full) throw new Error(`For a full run: unset ${excluded.join(" ")}`);
  }
  const pkg = readPackage(dir);
  if (Boolean(pkg.scripts["up:all"]) !== Boolean(pkg.scripts["down:all"]))
    throw new Error("Define up:all and down:all together");
  const bin = join(dir, name === "dokploy" ? "e2e" : "", "node_modules/.bin/attest");
  if ((pkg.dependencies?.["@sageox/attest"] || pkg.devDependencies?.["@sageox/attest"]) && !existsSync(bin))
    throw new Error(`Install dependencies: ./example ${name} install`);
  if (["gastown-wasteland", "temporal-ui", "homeassistant", "dokploy"].includes(name)) {
    const result = spawnSync("shuru", ["checkpoint", "list"], { cwd: dir, encoding: "utf8", timeout: 15000 });
    if (result.status !== 0) throw new Error(`Check Shuru with shuru checkpoint list. See ${name}/README.md`);
    const images = new Set(result.stdout.split("\n").map((line) => line.trim().split(/\s+/)[0]));
    let image = "attest-base";
    if (name === "gastown-wasteland" || name === "temporal-ui") {
      image = wastelandCheckpoint(pkg.dependencies["@sageox/attest"], images, process.env.ATTEST_CHECKPOINT);
      process.env.ATTEST_CHECKPOINT = image;
    }
    if (!images.has(image))
      throw new Error(`Build the browser image: cd ${name} && bash node_modules/@sageox/attest/scripts/attest-base/build.sh` +
        (image === "attest-base" ? "" : ' --name "$ATTEST_CHECKPOINT"'));
  }
  return full && pkg.scripts["up:all"] ? ":all" : "";
}

function clearRuns(dir) {
  rmSync(join(dir, ".attest", "last-test.json"), { force: true });
}

async function all(name, entry, dir, args) {
  const full = args.length === 0;
  const suffix = checkSetup(name, dir, full);
  if (full) process.env.ATTEST_EXAMPLE_INVOCATION = randomUUID();
  else console.log("Partial run: explicit test arguments");
  let code = 1, batch;
  try {
    code = (await runScript(dir, "up" + suffix)).code;
    if (!code && !interrupted) {
      const previous = existingRuns(dir);
      clearRuns(dir);
      code = (await runScript(dir, "test", args)).code;
      console.log(`Test command: exit ${code}`);
      try {
        if (!interrupted) batch = await freeze(dir, entry, runScript, full, previous);
      } catch (error) {
        console.error(`Cannot publish: ${error.message}`);
        code ||= 1;
      } finally {
        // Keep run directories for diagnosis, but never offer an incomplete
        // batch as the default for a subsequent standalone publish.
        if (!batch) clearRuns(dir);
      }
    }
  } finally {
    const down = (await runScript(dir, "down" + suffix, [], false, true)).code;
    console.log(down ? `Cleanup failed (exit ${down})` : "Cleanup complete");
    code ||= down;
  }
  if (batch) {
    const published = await publish(dir, batch, execute);
    code ||= published;
  }
  return interrupted || code;
}

export async function main(argv) {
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
  if (mappingErrors({ [first]: entry }).length) throw new Failure("Invalid mapping in examples.json");
  const dir = join(root, first);
  delete process.env.ATTEST_EXAMPLE_INVOCATION;
  if (command === "all" || command === "publish") preflight(dir, entry);
  const lock = join(dir, ".attest", "example.lock");
  mkdirSync(dirname(lock), { recursive: true });
  try {
    writeFileSync(lock, String(process.pid), { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Failure(`Another command holds ${lock}. Check its PID before removing a stale lock.`);
  }
  try {
    if (command === "install") return (await install(dir)).code;
    if (command === "publish") return await publish(dir, await freeze(dir, entry, runScript, false), execute);
    if (command === "all") return await all(first, entry, dir, args);
    if (command === "test") clearRuns(dir);
    return (await runScript(dir, command, args)).code;
  } finally {
    rmSync(lock, { force: true });
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.on("SIGINT", interrupt);
    process.on("SIGTERM", interrupt);
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(`example: ${error.message}`);
    process.exitCode = error instanceof Failure ? error.code : 1;
  }
}
