#!/usr/bin/env node
// The Wasteland the scenarios run against: Wasteland's own e2e servers, built
// from a pinned commit, behind the gate.
//
//   node fixture/fixture.mjs up       build (once per revision) and start; safe to run twice
//   node fixture/fixture.mjs status   what is running, and which revision
//   node fixture/fixture.mjs down     stop everything; the build cache stays
//
//   browser (session microVM) ──► gate :14180 ──► test/e2e/webserver :14181 ──► test/e2e/hostedapi :14182
//                                   (0.0.0.0)       (127.0.0.1, web/dist)         (127.0.0.1, DoltHub double,
//                                                                                  a child of the gate)
//
// Env:
//   WASTELAND_REF   commit to clone from github.com/gastownhall/wasteland (default: the pinned baseline)
//   WASTELAND_SRC   a local checkout to build instead, as it is on disk: a candidate with a fix
//   GASTOWN_PORT    the gate's port (default 14180); the web server and API take the next two
//
// Builds, logs and the run record live in .gastown/ beside this directory.
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The Wasteland revision the six baseline failures were found on. */
export const PINNED_REVISION = "d5d969ec5be2579af2dc59e705bb9669bd695421";
const REPOSITORY = "https://github.com/gastownhall/wasteland";

const EXAMPLE = resolve(fileURLToPath(new URL("..", import.meta.url)));
const STATE = join(EXAMPLE, ".gastown");
const RUN = join(STATE, "run");
const invocation = process.env.ATTEST_EXAMPLE_INVOCATION;
const RECORD = join(RUN, "fixture.json");
const GATE_PORT = Number(process.env.GASTOWN_PORT || 14180);
const PORTS = { gate: GATE_PORT, web: GATE_PORT + 1, api: GATE_PORT + 2 };

function log(message) {
  console.error(`fixture: ${message}`);
}

function fail(message) {
  log(message);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: ["ignore", "inherit", "inherit"], ...options });
  if (result.error) fail(`cannot run ${command}: ${result.error.message}`);
  if (result.status !== 0) fail(`${command} ${args.join(" ")} exited with ${result.status}`);
}

function output(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  return result.status === 0 ? result.stdout.trim() : null;
}

function need(tool, versionArgs, hint) {
  if (output(tool, versionArgs) === null) fail(`${tool} is required: ${hint}`);
}

export function readRecord() {
  return existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : null;
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** The source tree to build, and the revision it is. */
function source() {
  if (process.env.WASTELAND_SRC) {
    const dir = resolve(process.env.WASTELAND_SRC);
    const head = output("git", ["-C", dir, "rev-parse", "HEAD"]);
    if (!head) fail(`WASTELAND_SRC=${dir} is not a git checkout`);
    // A candidate is usually a fix not yet committed; say so in the revision.
    const dirty = output("git", ["-C", dir, "status", "--porcelain", "--untracked-files=no"]);
    return { dir, revision: dirty ? `${head}+local-changes` : head, origin: dir, cached: false };
  }
  const ref = process.env.WASTELAND_REF || PINNED_REVISION;
  if (!/^[0-9a-f]{40}$/.test(ref)) fail(`WASTELAND_REF must be a full commit SHA, got "${ref}"`);
  const dir = join(STATE, "src", ref);
  if (!existsSync(join(dir, ".git"))) {
    log(`cloning ${REPOSITORY} at ${ref}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    run("git", ["-C", dir, "init", "--quiet"]);
    run("git", ["-C", dir, "fetch", "--quiet", "--depth", "1", REPOSITORY, ref]);
    run("git", ["-C", dir, "-c", "advice.detachedHead=false", "checkout", "--quiet", "FETCH_HEAD"]);
  }
  const head = output("git", ["-C", dir, "rev-parse", "HEAD"]);
  if (head !== ref) fail(`${dir} is at ${head}, not ${ref}; delete it and run up again`);
  return { dir, revision: ref, origin: REPOSITORY, cached: true };
}

/** Builds the web UI and the two e2e servers, the way Wasteland's Playwright setup does. */
function build(src) {
  const bin = join(STATE, "bin", src.cached ? src.revision : "local");
  const stamp = join(bin, "built.json");
  if (src.cached && existsSync(stamp)) return bin;
  mkdirSync(bin, { recursive: true });
  log(`building the web UI of ${src.revision}`);
  run("bun", ["install", "--frozen-lockfile"], { cwd: join(src.dir, "web") });
  run("bun", ["run", "build"], { cwd: join(src.dir, "web") });
  log("building test/e2e/hostedapi and test/e2e/webserver");
  for (const server of ["hostedapi", "webserver"])
    run("go", ["build", "-o", join(bin, server), `./test/e2e/${server}`], { cwd: src.dir });
  writeFileSync(stamp, `${JSON.stringify({ revision: src.revision, builtAt: new Date().toISOString() })}\n`);
  return bin;
}

function start(name, command, args, env = {}) {
  const logFile = join(RUN, `${name}.log`);
  const fd = openSync(logFile, "a");
  const child = spawn(command, args, {
    detached: true,
    stdio: ["ignore", fd, fd],
    env: { ...process.env, ...env },
  });
  closeSync(fd);
  child.unref();
  return { pid: child.pid, log: logFile };
}

async function waitFor(name, url, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      // Any answer means the server is up; /healthz may also probe DoltHub.
      await fetch(url, { signal: AbortSignal.timeout(2_000) });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  fail(`${name} did not answer at ${url} within ${timeoutMs / 1000} s; see ${join(RUN, `${name}.log`)}`);
}

async function json(url, init) {
  const response = await fetch(url, init);
  const text = await response.text();
  if (!response.ok) throw new Error(`${init?.method ?? "GET"} ${new URL(url).pathname}: ${response.status} ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

/**
 * Before any scenario runs: a seeded job is visible to a signed-in actor
 * through the gate, the way the browser will ask for it. Leaves the fixture reset.
 */
async function smoke() {
  const gate = `http://127.0.0.1:${PORTS.gate}`;
  const post = (path, body) =>
    json(`${gate}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  await post("/__attest/reset");
  await post("/__attest/seed", { jobs: [{ id: "w-fixture-smoke", title: "Fixture smoke job" }] });
  const signIn = await fetch(`${gate}/__attest/sign-in?as=alice&next=/`);
  const cookies = signIn.headers.getSetCookie().map((c) => c.split(";")[0]);
  if (!signIn.ok || cookies.length !== 2) throw new Error(`sign-in answered ${signIn.status} with ${cookies.length} cookies`);
  const board = await json(`${gate}/api/wanted`, { headers: { cookie: cookies.join("; "), "x-wasteland": "e2e/wl-commons" } });
  const ids = (board.items ?? []).map((item) => item.id);
  if (!ids.includes("w-fixture-smoke")) throw new Error(`the signed-in board lists ${JSON.stringify(ids)}, not the seeded job`);
  await post("/__attest/reset");
}

async function up() {
  const record = readRecord();
  if (record && invocation && record.invocation !== invocation)
    fail("another fixture exists; run `./example gastown-wasteland down` before all");
  if (record && Object.values(record.pids).every(alive)) {
    // Up on another tree or commit than the one asked for: going on would run
    // the scenarios against the wrong Wasteland.
    const wanted = process.env.WASTELAND_SRC
      ? resolve(process.env.WASTELAND_SRC)
      : process.env.WASTELAND_REF || PINNED_REVISION;
    const running = record.source === REPOSITORY ? record.revision : record.source;
    if (wanted !== running)
      fail(`up on ${running}, not ${wanted}; run \`npm run down\` first`);
    log(`already up: Wasteland ${record.revision} at http://<this machine>:${record.ports.gate}`);
    if (process.env.WASTELAND_SRC) log("a WASTELAND_SRC build is not rebuilt while up; run down and up again after changing it");
    return;
  }
  if (record) await down();

  need("git", ["--version"], "install git");
  need("go", ["version"], "install Go 1.26 or newer (https://go.dev/dl/)");
  need("bun", ["--version"], "install Bun, which builds Wasteland's web UI (https://bun.sh)");
  need("dolt", ["version"], "install Dolt, which backs Wasteland's DoltHub double (https://docs.dolthub.com)");

  const src = source();
  const bin = build(src);
  mkdirSync(RUN, { recursive: true });

  // Dolt commits in the DoltHub double need an author; a fixture-local Dolt
  // home keeps that out of your own Dolt configuration.
  const doltHome = join(STATE, "dolt-home");
  if (!existsSync(join(doltHome, ".dolt", "config_global.json"))) {
    mkdirSync(doltHome, { recursive: true });
    for (const [key, value] of [["user.name", "Attest fixture"], ["user.email", "fixture@attest.invalid"]])
      run("dolt", ["config", "--global", "--add", key, value], { env: { ...process.env, DOLT_ROOT_PATH: doltHome } });
  }

  const web = `http://127.0.0.1:${PORTS.web}`;
  const processes = {
    web: start("web", join(bin, "webserver"), [
      "-addr", `127.0.0.1:${PORTS.web}`,
      "-dir", join(src.dir, "web", "dist"),
      "-api", `http://127.0.0.1:${PORTS.api}`,
    ]),
    // The gate runs the hosted API itself, and starts a new one on every reset.
    gate: start(
      "gate",
      process.execPath,
      [
        join(EXAMPLE, "fixture", "gate.mjs"),
        "--port", String(PORTS.gate),
        "--web", web,
        "--api-port", String(PORTS.api),
        "--api-bin", join(bin, "hostedapi"),
        "--api-root", join(RUN, "dolthub"),
        "--revision", src.revision,
      ],
      { DOLT_ROOT_PATH: doltHome },
    ),
  };
  writeFileSync(
    RECORD,
    `${JSON.stringify(
      {
        invocation,
        revision: src.revision,
        source: src.origin,
        ports: PORTS,
        pids: Object.fromEntries(Object.entries(processes).map(([name, p]) => [name, p.pid])),
        startedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
  );

  await waitFor("web", `${web}/`);
  await waitFor("gate", `http://127.0.0.1:${PORTS.gate}/__attest/health`);
  try {
    await smoke();
  } catch (error) {
    fail(`the fixture is up but a signed-in actor cannot see a seeded job: ${error.message}. Logs: ${RUN}`);
  }
  log(`up: Wasteland ${src.revision} at http://<this machine>:${PORTS.gate}; logs in ${RUN}`);
}

async function down() {
  const record = readRecord();
  if (!record) {
    log("nothing is running");
    return;
  }
  // The runner also calls down after a refused startup.
  if (invocation && record.invocation !== invocation) return;
  for (const [name, pid] of Object.entries(record.pids)) {
    if (!alive(pid)) continue;
    process.kill(pid, "SIGTERM");
    for (let i = 0; i < 20 && alive(pid); i++) await new Promise((r) => setTimeout(r, 250));
    if (alive(pid)) process.kill(pid, "SIGKILL");
    log(`stopped ${name}`);
  }
  // The gate stops its hosted API on the way out; this catches a gate that was killed.
  const apiPid = existsSync(join(RUN, "api.pid")) ? Number(readFileSync(join(RUN, "api.pid"), "utf8")) : 0;
  if (apiPid > 0 && alive(apiPid)) process.kill(apiPid, "SIGKILL");
  rmSync(RUN, { recursive: true, force: true });
}

function status() {
  const record = readRecord();
  if (!record) {
    console.log("down");
    return;
  }
  const states = Object.entries(record.pids).map(([name, pid]) => `${name} ${alive(pid) ? "running" : "stopped"}`);
  console.log(`Wasteland ${record.revision} (${record.source}), gate port ${record.ports.gate}: ${states.join(", ")}`);
}

const command = process.argv[2];
if (command === "up") await up();
else if (command === "down") await down();
else if (command === "status") status();
else fail("usage: fixture.mjs up | down | status");
