#!/usr/bin/env node
// The address the session browser opens. It forwards everything to the
// Temporal Web UI container, unchanged, and adds a small control API under
// /__attest/ for the scenarios:
//
//   GET  /__attest/health                    the gate answers; the Temporal server and UI versions it fronts
//   POST /__attest/namespace                 {label}: a new namespace for one scenario, with the store's worker polling it
//   POST /__attest/seed                      {namespace, workflows}: start them, return once each is in its state and listed so
//   GET  /__attest/workflow?namespace=&id=   what Temporal holds for that workflow's latest run, and its payments
//   GET  /__attest/schedule?namespace=&id=   what Temporal holds for that schedule: paused, its note, its runs
//   POST /__attest/fix                       {namespace}: deploy the shipping-label fix to that namespace's worker
//   GET  /__attest/exchanges?prefix=&since=  the Web UI API requests the browser made, and when each answer reached it
//
//   node fixture/gate.mjs --port 14280 --ui http://127.0.0.1:14281 --temporal 127.0.0.1:14282
import http from "node:http";
import { parseArgs } from "node:util";
import { ExchangeLog, namespaceParam } from "./gate-core.mjs";
import { openStore } from "./store.mjs";

const { values: args } = parseArgs({
  options: {
    port: { type: "string" },
    bind: { type: "string", default: "0.0.0.0" },
    ui: { type: "string" },
    temporal: { type: "string" },
    "ui-version": { type: "string", default: "unknown" },
  },
});
for (const name of ["port", "ui", "temporal"]) if (!args[name]) throw new Error(`gate: --${name} is required`);
const UI = new URL(args.ui);

const log = new ExchangeLog();
const store = await openStore(args.temporal);

function sendJson(res, status, value) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

/**
 * Passes a request to the Web UI as the browser sent it. Only Host changes, to
 * the UI's own, so its server sees the address it serves; Origin and Referer
 * stay the browser's. Requests to the UI's API are logged with the moment
 * their answer was fully handed to the browser.
 */
function forward(req, res, url) {
  const entry = url.pathname.startsWith("/api/") ? log.open(req.method ?? "GET", url.pathname + url.search) : null;
  const upstream = http.request(
    {
      host: UI.hostname,
      port: UI.port,
      method: req.method,
      path: url.pathname + url.search,
      headers: { ...req.headers, host: UI.host },
    },
    (answer) => {
      if (entry) log.answered(entry, answer.statusCode ?? 0);
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    },
  );
  if (entry) res.on("close", () => log.consumed(entry));
  upstream.on("error", (error) => {
    if (entry) log.answered(entry, 502);
    if (!res.headersSent) sendJson(res, 502, { error: `the Web UI did not answer: ${error.message}` });
    else res.destroy();
  });
  req.pipe(upstream);
}

async function control(req, res, url) {
  const route = `${req.method} ${url.pathname}`;
  if (route === "GET /__attest/health") {
    return sendJson(res, 200, { temporal: await store.serverVersion(), ui: args["ui-version"] });
  }
  if (route === "POST /__attest/namespace") {
    const { label } = await readJson(req);
    return sendJson(res, 200, { namespace: await store.createNamespace(String(label ?? "")) });
  }
  if (route === "POST /__attest/seed") {
    const body = await readJson(req);
    if (!Array.isArray(body.workflows)) throw new Error("workflows must be a list");
    return sendJson(res, 200, await store.seed(namespaceParam(body.namespace), body.workflows));
  }
  if (route === "GET /__attest/workflow") {
    const namespace = namespaceParam(url.searchParams.get("namespace"));
    return sendJson(res, 200, await store.describe(namespace, String(url.searchParams.get("id") ?? "")));
  }
  if (route === "GET /__attest/schedule") {
    const namespace = namespaceParam(url.searchParams.get("namespace"));
    return sendJson(res, 200, await store.describeSchedule(namespace, String(url.searchParams.get("id") ?? "")));
  }
  if (route === "POST /__attest/fix") {
    const body = await readJson(req);
    return sendJson(res, 200, store.deployFix(namespaceParam(body.namespace)));
  }
  if (route === "GET /__attest/exchanges") {
    const prefix = url.searchParams.get("prefix") ?? "";
    const since = Number(url.searchParams.get("since") ?? 0);
    return sendJson(res, 200, { now: Date.now(), exchanges: log.list(prefix, since) });
  }
  return sendJson(res, 404, { error: `no control route ${route}` });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://gate");
  if (!url.pathname.startsWith("/__attest/")) return forward(req, res, url);
  control(req, res, url).catch((error) => {
    console.error(`gate: ${req.method} ${url.pathname} failed: ${error.stack ?? error}`);
    if (!res.headersSent) sendJson(res, 500, { error: String(error.message ?? error) });
  });
});

async function stop() {
  server.close();
  await store.close().catch(() => {});
  process.exit(0);
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);

server.listen(Number(args.port), args.bind, () => {
  console.error(`gate: listening on ${args.bind}:${args.port}, forwarding to ${UI.origin}`);
});
