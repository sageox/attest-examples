#!/usr/bin/env node
// The Temporal the scenarios run against: Temporal's own dev server and Web UI
// images, pinned, in Docker, behind the gate.
//
//   node fixture/fixture.mjs up       pull and start; safe to run twice
//   node fixture/fixture.mjs status   what is running, and which versions
//   node fixture/fixture.mjs down     stop and remove everything
//
//   browser (session microVM) ──► gate :14280 ──► temporalio/ui :14281 ──► temporalio/temporal :14282
//                                  (0.0.0.0)       (127.0.0.1, container)     (127.0.0.1, start-dev)
//                                      └── the store's worker and seeder (Temporal's TypeScript SDK) ──┘
//
// Env:
//   TEMPORAL_UI_VERSION   temporalio/ui image tag (default: the pinned one below)
//   TEMPORAL_VERSION      temporalio/temporal image tag, the CLI whose dev server runs Temporal
//   TEMPORAL_UI_PORT      the gate's port (default 14280); the UI and the server take the next two
//
// Logs and the run record live in .temporal/ beside this directory.
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The versions this example's scenarios were proven on. */
export const PINNED = { ui: "2.61.0", temporal: "1.11.0" };

const EXAMPLE = resolve(fileURLToPath(new URL("..", import.meta.url)));
const RUN = join(EXAMPLE, ".temporal", "run");
const RECORD = join(RUN, "fixture.json");
const COMPOSE = join(EXAMPLE, "fixture", "compose.yaml");
const invocation = process.env.ATTEST_EXAMPLE_INVOCATION;
const GATE_PORT = Number(process.env.TEMPORAL_UI_PORT || 14280);
const PORTS = { gate: GATE_PORT, ui: GATE_PORT + 1, temporal: GATE_PORT + 2 };
const TAG = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;

function log(message) {
  console.error(`fixture: ${message}`);
}

function fail(message) {
  log(message);
  process.exit(1);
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

function versions() {
  const ui = process.env.TEMPORAL_UI_VERSION || PINNED.ui;
  const temporal = process.env.TEMPORAL_VERSION || PINNED.temporal;
  for (const [name, tag] of [["TEMPORAL_UI_VERSION", ui], ["TEMPORAL_VERSION", temporal]])
    if (!TAG.test(tag)) fail(`${name} must be an image tag, got "${tag}"`);
  return { ui, temporal };
}

/**
 * docker compose for this fixture's project, with the versions and ports it
 * was asked for. Teardown passes the recorded ports: the project name comes
 * from the gate port, and `down` may run without the TEMPORAL_UI_PORT that
 * `up` was given.
 */
function compose(args, wanted, ports = PORTS) {
  const env = {
    ...process.env,
    COMPOSE_PROJECT_NAME: `attest-temporal-ui-${ports.gate}`,
    TEMPORAL_UI_VERSION: wanted.ui,
    TEMPORAL_VERSION: wanted.temporal,
    TEMPORAL_UI_HOST_PORT: String(ports.ui),
    TEMPORAL_GRPC_PORT: String(ports.temporal),
  };
  return spawnSync("docker", ["compose", "-f", COMPOSE, ...args], { env, stdio: ["ignore", "inherit", "inherit"] });
}

function start(name, command, args) {
  const logFile = join(RUN, `${name}.log`);
  const fd = openSync(logFile, "a");
  const child = spawn(command, args, { detached: true, stdio: ["ignore", fd, fd], env: process.env });
  closeSync(fd);
  child.unref();
  return child.pid;
}

async function json(url, init) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(90_000) });
  const text = await response.text();
  if (!response.ok) throw new Error(`${init?.method ?? "GET"} ${new URL(url).pathname}: ${response.status} ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

async function waitFor(what, probe, timeoutMs = 180_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      return await probe();
    } catch (error) {
      last = error;
      await new Promise((r) => setTimeout(r, 1_000));
    }
  }
  fail(`${what} within ${timeoutMs / 1000} s: ${last?.message}. Logs: ${RUN}, docker compose -p attest-temporal-ui-${PORTS.gate} logs`);
}

/**
 * Before any scenario runs: an order seeded through the gate is listed by
 * the Web UI's own API, through the gate, the way the browser will ask for it.
 */
async function smoke() {
  const gate = `http://127.0.0.1:${PORTS.gate}`;
  const post = (path, body) =>
    json(`${gate}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const { namespace } = await post("/__attest/namespace", { label: "smoke" });
  await post("/__attest/seed", { namespace, workflows: [{ kind: "order", id: "order-smoke", outcome: "ships" }] });
  const listed = await json(`${gate}/api/v1/namespaces/${namespace}/workflows?query=`);
  const ids = (listed.executions ?? []).map((e) => e.execution?.workflowId);
  if (!ids.includes("order-smoke")) throw new Error(`the Web UI lists ${JSON.stringify(ids)}, not the seeded order`);
}

async function up() {
  const wanted = versions();
  const record = readRecord();
  if (record && invocation && record.invocation !== invocation)
    fail("another fixture exists; run `./example temporal-ui down` before all");
  if (record && alive(record.pids.gate)) {
    if (record.versions.ui !== wanted.ui || record.versions.temporal !== wanted.temporal)
      fail(`up on UI ${record.versions.ui} and Temporal CLI ${record.versions.temporal}, not ${wanted.ui} and ${wanted.temporal}; run \`npm run down\` first`);
    log(`already up: Temporal Web UI ${record.versions.ui} at http://<this machine>:${record.ports.gate}`);
    return;
  }
  if (record) await down();
  if (spawnSync("docker", ["compose", "version"], { stdio: "ignore" }).status !== 0)
    fail("Docker with the compose plugin is required (https://docs.docker.com/get-docker/)");

  mkdirSync(RUN, { recursive: true });
  // Written first, so a failed start can still be taken down.
  const pending = { invocation, versions: wanted, ports: PORTS, pids: {}, startedAt: new Date().toISOString() };
  writeFileSync(RECORD, `${JSON.stringify(pending, null, 2)}\n`);
  log(`starting temporalio/temporal:${wanted.temporal} and temporalio/ui:${wanted.ui}`);
  if (compose(["up", "-d", "--wait", "--quiet-pull"], wanted).status !== 0) fail("docker compose up failed");

  // The UI answers its namespace list only once the dev server does.
  await waitFor("the Web UI did not reach Temporal", () => json(`http://127.0.0.1:${PORTS.ui}/api/v1/namespaces`));
  const gate = start("gate", process.execPath, [
    join(EXAMPLE, "fixture", "gate.mjs"),
    "--port", String(PORTS.gate),
    "--ui", `http://127.0.0.1:${PORTS.ui}`,
    "--temporal", `127.0.0.1:${PORTS.temporal}`,
    "--ui-version", wanted.ui,
  ]);
  // Recorded before the health wait, so an interrupted or failed start still
  // leaves `down` the PID it must stop.
  writeFileSync(RECORD, `${JSON.stringify({ ...pending, pids: { gate } }, null, 2)}\n`);
  const health = await waitFor("the gate did not answer", () => json(`http://127.0.0.1:${PORTS.gate}/__attest/health`), 120_000);
  writeFileSync(
    RECORD,
    `${JSON.stringify({ ...pending, versions: { ...wanted, server: health.temporal }, pids: { gate } }, null, 2)}\n`,
  );
  try {
    await smoke();
  } catch (error) {
    fail(`the fixture is up but the Web UI does not list a seeded order: ${error.message}. Logs: ${RUN}`);
  }
  log(`up: Temporal Web UI ${wanted.ui} (server ${health.temporal}) at http://<this machine>:${PORTS.gate}; logs in ${RUN}`);
}

async function down() {
  const record = readRecord();
  // The runner also calls down after a refused startup.
  if (record && invocation && record.invocation !== invocation) return;
  const pid = record?.pids?.gate;
  if (pid && alive(pid)) {
    process.kill(pid, "SIGTERM");
    for (let i = 0; i < 40 && alive(pid); i++) await new Promise((r) => setTimeout(r, 250));
    if (alive(pid)) process.kill(pid, "SIGKILL");
    log("stopped the gate");
  }
  if (compose(["down", "--volumes", "--remove-orphans", "--timeout", "5"], record?.versions ?? versions(), record?.ports ?? PORTS).status !== 0)
    fail("docker compose down failed");
  rmSync(RUN, { recursive: true, force: true });
}

function status() {
  const record = readRecord();
  if (!record) {
    console.log("down");
    return;
  }
  const gate = record.pids.gate && alive(record.pids.gate) ? "running" : "stopped";
  console.log(`Temporal Web UI ${record.versions.ui}, Temporal CLI ${record.versions.temporal}, gate port ${record.ports.gate}: gate ${gate}`);
}

const command = process.argv[2];
if (command === "up") await up();
else if (command === "down") await down();
else if (command === "status") status();
else fail("usage: fixture.mjs up | down | status");
