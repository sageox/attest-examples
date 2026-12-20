#!/usr/bin/env node
// Freeze finished Attest runs into the exports `ox attest publish` reads.
//
//   node scripts/export-run.mjs                    # the runs of the last `npm test`
//   node scripts/export-run.mjs <run-id> [...]     # specific runs
//
// An export is built from the run directory exactly as the run left it, never
// from the current checkout, so a published report describes that run and
// nothing newer. Each names the Temporal Web UI and server versions its run
// drove, as recorded when the run ended. Prints one absolute export directory
// per line on stdout, in the order of the runs, and nothing else there.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportFrozenRun } from "@sageox/attest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const RUNS_ROOT = join(ROOT, ".attest/runs");
const EXPORTS_ROOT = join(ROOT, ".attest/exports");
const LAST_TEST = join(ROOT, ".attest/last-test.json");
const VERSIONS = join(ROOT, ".attest/versions.json");

function lastRuns() {
  if (!existsSync(LAST_TEST)) throw new Error(`${LAST_TEST} is missing; run npm test first`);
  const { runs } = JSON.parse(readFileSync(LAST_TEST, "utf8"));
  if (!Array.isArray(runs) || runs.length === 0) throw new Error(`${LAST_TEST} records no runs; run npm test first`);
  return runs;
}

try {
  const runIds = process.argv.length > 2 ? process.argv.slice(2) : lastRuns();
  // Checked for every run before any is exported, so a bad ID exports nothing.
  for (const runId of runIds) {
    // A run ID becomes a path below; anything else could point outside the runs.
    if (!/^run_[A-Za-z0-9_-]+$/.test(String(runId))) throw new Error(`not a run ID: ${runId}`);
    if (!existsSync(join(RUNS_ROOT, runId, "run-report.json")))
      throw new Error(`${join(RUNS_ROOT, runId)} has no run-report.json; the run did not finish`);
  }
  const versions = existsSync(VERSIONS) ? JSON.parse(readFileSync(VERSIONS, "utf8")) : {};
  for (const runId of runIds) {
    const outDir = join(EXPORTS_ROOT, runId);
    // An export is frozen once; rebuilding it would let today's files leak in.
    if (!existsSync(outDir)) {
      const ran = versions[runId];
      if (!ran) console.error(`export: no Temporal versions recorded for ${runId}; its export will not name them`);
      await exportFrozenRun({
        runDir: join(RUNS_ROOT, runId),
        outDir,
        extensions: ran
          ? { temporal_ui_version: ran.ui, temporal_cli_version: ran.temporal, temporal_server_version: ran.server ?? "unknown" }
          : {},
      });
    }
    console.log(outDir);
  }
} catch (error) {
  console.error(`export: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
