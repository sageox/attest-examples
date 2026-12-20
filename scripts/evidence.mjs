// Read the immutable compiler snapshot that belongs to each run. In a
// multi-pass suite the working compiled plans already describe another pass.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";

export function readJSON(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new Error(`Missing or invalid ${file}`);
  }
}

export function lastRuns(dir) {
  const file = join(dir, ".attest", "last-test.json");
  const { runs } = readJSON(file);
  if (!Array.isArray(runs) || !runs.length || new Set(runs).size !== runs.length ||
      runs.some((id) => typeof id !== "string" || !/^run_[A-Za-z0-9_-]+$/.test(id)))
    throw new Error(`${file} must be {"runs": ["run_…", …]} with unique finished run IDs`);
  return runs;
}

function stateDir(dir) {
  const name = basename(dir);
  const app = { dokploy: "e2e", homeassistant: "tests/bdd" }[name] ?? "";
  return join(dir, app, ".attest");
}

export function existingRuns(dir) {
  const path = join(stateDir(dir), "runs");
  return new Set(existsSync(path) ? readdirSync(path) : []);
}

export function coverage(dir, runs, full) {
  const name = basename(dir);
  const state = stateDir(dir);
  if (name === "homeassistant") {
    const { passes } = readJSON(join(state, "last-bdd.json"));
    const ids = passes.filter((pass) => pass.runId).map((pass) => pass.runId);
    if (JSON.stringify(ids) !== JSON.stringify(runs) || (full && runs.length !== 3) ||
        passes.some((pass) => !pass.runId && pass.status !== "nothing to run"))
      throw new Error("Incomplete or mismatched Home Assistant passes");
  }
  const planned = new Set();
  let pending = 0;
  const seen = new Set();
  let passed = 0;
  const reports = runs.map((id, pass) => {
    const path = join(state, "runs", id);
    const report = readJSON(join(path, "run-report.json"));
    const snapshot = readJSON(join(path, "corpus-snapshot.json"));
    if (report.runId !== id || snapshot.runId !== id || !snapshot.corpusHash ||
        !["passed", "failed", "mixed"].includes(report.finalizeStatus) || !report.scenarios.length)
      throw new Error(`Unfinished or mismatched run ${id}`);
    // The final pass compiles the broadest plan and includes prior passes.
    pending = 0;
    const compiled = new Set();
    for (const feature of snapshot.features) {
      for (const scenario of feature.scenarios) {
        if (scenario.status.kind === "excluded-tag") {
          pending++;
          continue;
        }
        if (scenario.status.kind !== "compiled") throw new Error(`Missing compiled plan for ${id}`);
        for (const item of scenario.rows.length ? scenario.rows : [scenario]) {
          planned.add(item.scenarioInstanceId);
          if (full && name === "homeassistant") {
            const tags = scenario.tags.merged;
            const expected = tags.includes("@finding") ? 2 : tags.includes("@restart") ? 1 : 0;
            if (expected !== pass) continue;
          }
          compiled.add(item.scenarioInstanceId);
        }
      }
    }
    const cases = new Map();
    for (const { scenarioInstanceId: key, report: { outcome } } of report.scenarios) {
      if (!key || seen.has(key) || !compiled.has(key) || !["passed", "failed"].includes(outcome))
        throw new Error(`Duplicate, unexpected or unfinished case in ${id}`);
      seen.add(key);
      cases.set(key, outcome);
      if (outcome === "passed") passed++;
    }
    return { id, cases, hash: snapshot.corpusHash };
  });
  console.log(`Coverage${full ? "" : " (partial)"}: ${seen.size} of ${planned.size} cases, ${pending} pending/excluded definitions`);
  console.log(`Tests: ${passed} passed, ${seen.size - passed} failed`);
  if (full && seen.size !== planned.size) throw new Error("Incomplete case coverage");
  return reports;
}

// Attest gives each terminal outcome an evidence page named by instance ID.
// Verify the entire batch before the first public upload.
export function verifyExport(dir, { id, cases, hash }, full) {
  const path = join(dir, ".attest", "exports", id);
  const run = readJSON(join(path, "run.json"));
  const required = {
    "gastown-wasteland": ["wasteland_revision"],
    dokploy: ["dokploy_version", "dokploy_image"],
    homeassistant: ["ha_version"],
    "temporal-ui": ["temporal_ui_version", "temporal_server_version"],
  }[basename(dir)] ?? [];
  if (run.source_run_id !== id || run.extensions?.["attest.corpus_hash"] !== hash ||
      (full && required.some((key) => !run.extensions[key])))
    throw new Error(`Wrong or missing export provenance for ${id}`);
  const expected = new Map(cases);
  for (const { status, evidence_entrypoint: page } of run.outcomes) {
    if (status === "pending" || status === "not_run") continue;
    const key = basename(page, ".html");
    if (page !== `report/scenarios/${key}.html` || expected.get(key) !== status || !existsSync(join(path, page)))
      throw new Error(`Invalid exported outcome for ${id}`);
    expected.delete(key);
  }
  if (expected.size) throw new Error(`Incomplete export for ${id}`);
  return path;
}
