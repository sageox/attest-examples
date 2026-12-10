#!/usr/bin/env node
// The address the session browser opens. It forwards everything to
// Wasteland's own e2e web server, unchanged, and adds a small control API
// under /__attest/ for the scenarios:
//
//   GET  /__attest/health               the gate answers, and which revision it fronts
//   POST /__attest/reset                a new hosted API process (empty caches, fresh DoltHub double), and forget holds, profiles, exchanges
//   POST /__attest/seed                 {jobs, profiles}: rows through /__test/seed (merged: false puts a
//                                       job on its poster's fork branch only), profiles kept here
//   GET  /__attest/sign-in?as=&next=    a session for that actor through /__test/session, then `next`
//   POST /__attest/hold                 {method, path, query}: hold the next matching response
//   POST /__attest/release              {hold}: send that response, answer once the browser has it
//   GET  /__attest/exchanges?path=&since=   what was received, held, released and handed over, and when
//
// The gate also runs Wasteland's hosted e2e API (test/e2e/hostedapi) as its
// child and starts a new one on every reset. That API keeps a 30-second read
// cache that its own /__test/reset does not clear, so a board listed in one
// scenario could otherwise be served to the next.
//
//   node fixture/gate.mjs --port 14180 --web http://127.0.0.1:14181 \
//     --api-port 14182 --api-bin <hostedapi> --api-root <dir> --revision <sha>
import { spawn } from "node:child_process";
import { closeSync, openSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { GateState, searchProfiles, seedRequest, UPSTREAM } from "./gate-core.mjs";

const { values: args } = parseArgs({
  options: {
    port: { type: "string" },
    bind: { type: "string", default: "0.0.0.0" },
    web: { type: "string" },
    "api-port": { type: "string" },
    "api-bin": { type: "string" },
    "api-root": { type: "string" },
    revision: { type: "string", default: "unknown" },
  },
});
for (const name of ["port", "web", "api-port", "api-bin", "api-root"])
  if (!args[name]) throw new Error(`gate: --${name} is required`);
const API = `http://127.0.0.1:${args["api-port"]}`;

const state = new GateState();
// Held responses are let go after this long even if no scenario releases
// them, so a failed scenario cannot leave a browser request hanging forever.
const MAX_HOLD_MS = 120_000;

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function readJson(req) {
  const raw = (await readBody(req)).toString("utf8");
  return raw === "" ? {} : JSON.parse(raw);
}

let api = null;
let generation = 0;

/** Starts a hosted API on an empty DoltHub double and waits until it answers. */
async function startApi() {
  generation += 1;
  const root = join(args["api-root"], String(generation));
  rmSync(args["api-root"], { recursive: true, force: true });
  const log = openSync(join(args["api-root"], "..", "api.log"), "a");
  api = spawn(args["api-bin"], ["-addr", `127.0.0.1:${args["api-port"]}`, "-root", root], {
    stdio: ["ignore", log, log],
  });
  closeSync(log);
  writeFileSync(join(args["api-root"], "..", "api.pid"), `${api.pid}\n`);
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (api.exitCode !== null) throw new Error(`the hosted API exited with ${api.exitCode}; see api.log`);
    try {
      await fetch(`${API}/healthz`, { signal: AbortSignal.timeout(2_000) });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error("the hosted API did not answer within 60 s; see api.log");
}

async function stopApi() {
  if (!api || api.exitCode !== null) return;
  const exited = new Promise((resolve) => api.once("exit", resolve));
  api.kill("SIGTERM");
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 5_000))]);
  if (api.exitCode === null) api.kill("SIGKILL");
}

async function callApi(path, body) {
  const response = await fetch(new URL(path, API), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${text.slice(0, 300)}`);
  return text === "" ? {} : JSON.parse(text);
}

/** The real response from Wasteland's web server, read in full. */
async function forward(req, url, body) {
  const headers = { ...req.headers };
  delete headers.host;
  delete headers.connection;
  const response = await fetch(new URL(url.pathname + url.search, args.web), {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
    redirect: "manual",
  });
  const out = {};
  response.headers.forEach((value, key) => {
    // fetch has already decoded the body, so its framing headers no longer apply.
    if (!["content-encoding", "content-length", "transfer-encoding", "connection"].includes(key)) out[key] = value;
  });
  const setCookies = response.headers.getSetCookie();
  if (setCookies.length > 0) out["set-cookie"] = setCookies;
  return { status: response.status, headers: out, body: Buffer.from(await response.arrayBuffer()) };
}

/** The profile lookup, answered from the seeded profiles; see searchProfiles. */
function profileLookup(url) {
  const body = Buffer.from(JSON.stringify(searchProfiles(state.profiles, url.searchParams.get("q") ?? "")));
  return { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store" }, body };
}

function send(res, exchange, answer) {
  exchange.status = answer.status;
  res.on("finish", () => {
    exchange.consumedAt = state.now();
    exchange.onConsumed?.();
  });
  res.writeHead(answer.status, answer.headers);
  res.end(answer.body);
}

async function proxy(req, res, url) {
  const body = await readBody(req);
  if (!url.pathname.startsWith("/api/")) {
    const answer = await forward(req, url, body);
    res.writeHead(answer.status, answer.headers);
    res.end(answer.body);
    return;
  }
  const { exchange, rule } = state.receive(req.method, url);
  const answer =
    req.method === "GET" && url.pathname === "/api/profile" ? profileLookup(url) : await forward(req, url, body);
  if (!rule) {
    send(res, exchange, answer);
    return;
  }
  // Held: the real answer is ready, and waits here until a release.
  exchange.heldAt = state.now();
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, MAX_HOLD_MS);
    exchange.release = () => {
      clearTimeout(timer);
      resolve();
    };
  });
  exchange.release = null;
  exchange.releasedAt = state.now();
  send(res, exchange, answer);
}

async function release(res, body) {
  const rule = state.rule(String(body.hold ?? ""));
  if (!rule) return sendJson(res, 404, { error: `no hold ${body.hold}` });
  const exchange = rule.exchange;
  if (!exchange || exchange.heldAt === null)
    return sendJson(res, 409, { error: `${rule.id} has not caught a request yet`, exchange: state.view(exchange) });
  if (exchange.consumedAt === null) {
    const consumed = new Promise((resolve) => {
      exchange.onConsumed = resolve;
    });
    exchange.release?.();
    await Promise.race([consumed, new Promise((resolve) => setTimeout(resolve, 10_000))]);
  }
  sendJson(res, 200, { released: exchange.consumedAt !== null, exchange: state.view(exchange) });
}

/** A JSON string literal that cannot close the inline script it sits in. */
function scriptString(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

function signInPage(next) {
  // The page a person lands on after DoltHub sign-in leaves the active
  // wasteland in localStorage; this does the same, then goes on.
  return `<!doctype html><meta charset="utf-8"><title>Signing in</title><script>
localStorage.setItem("wl_active", ${scriptString(UPSTREAM)});
sessionStorage.removeItem("wl_impersonate");
location.replace(${scriptString(next)});
</script>`;
}

async function signIn(res, url) {
  const actor = url.searchParams.get("as") ?? "";
  const next = url.searchParams.get("next") ?? "/";
  if (!next.startsWith("/") || next.startsWith("//")) return sendJson(res, 400, { error: "next must be a local path" });
  const session = await callApi("/__test/session", { actor });
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "set-cookie": [
      `${session.session_cookie_name}=${session.session_cookie_value}; Path=/; HttpOnly; SameSite=Lax`,
      `${session.subject_cookie_name}=${session.subject_cookie_value}; Path=/; HttpOnly; SameSite=Lax`,
    ],
  });
  res.end(signInPage(next));
}

async function control(req, res, url) {
  const route = `${req.method} ${url.pathname}`;
  switch (route) {
    case "GET /__attest/health":
      return sendJson(res, 200, { ok: true, revision: args.revision });
    case "POST /__attest/reset":
      state.reset();
      await stopApi();
      await startApi();
      return sendJson(res, 200, { reset: true, generation });
    case "POST /__attest/seed": {
      const body = await readJson(req);
      const jobs = Array.isArray(body.jobs) ? body.jobs : [];
      if (jobs.length > 0) await callApi("/__test/seed", seedRequest(jobs));
      state.profiles = Array.isArray(body.profiles) ? body.profiles : [];
      return sendJson(res, 200, { jobs: jobs.map((j) => j.id), profiles: state.profiles.map((p) => p.handle) });
    }
    case "GET /__attest/sign-in":
      return signIn(res, url);
    case "POST /__attest/hold": {
      const rule = state.arm(await readJson(req));
      return sendJson(res, 200, { hold: rule.id });
    }
    case "POST /__attest/release":
      return release(res, await readJson(req));
    case "GET /__attest/exchanges": {
      const path = url.searchParams.get("path") ?? undefined;
      const since = Number(url.searchParams.get("since") ?? 0);
      return sendJson(res, 200, { now: state.now(), exchanges: state.list({ path, since }) });
    }
    default:
      return sendJson(res, 404, { error: `no control route ${route}` });
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://gate.invalid");
  const handle = url.pathname.startsWith("/__attest/") ? control(req, res, url) : proxy(req, res, url);
  handle.catch((error) => {
    console.error(`gate: ${req.method} ${url.pathname}: ${error instanceof Error ? error.message : error}`);
    if (!res.headersSent) sendJson(res, 502, { error: String(error instanceof Error ? error.message : error) });
    else res.destroy();
  });
});

for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, async () => {
    await stopApi();
    process.exit(0);
  });

await startApi();
server.listen(Number(args.port), args.bind, () => {
  console.log(`gate: listening on ${args.bind}:${args.port}, web ${args.web}, api ${API}, revision ${args.revision}`);
});
