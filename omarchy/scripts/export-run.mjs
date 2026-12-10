#!/usr/bin/env node
// Freeze finished Attest runs into the exports `ox attest publish` reads.
//
//   node scripts/export-run.mjs                    # the run of the last `npm test`
//   node scripts/export-run.mjs <run-id> [...]     # the runs named
//
// Each export is built from the run directory exactly as the run left it,
// never from the current checkout, so a published report describes that run
// and nothing newer. Stdout is one absolute export directory per line and
// nothing else: the example runner reads it line by line.
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exportFrozenRun } from "@sageox/attest";
import { exportRuns, readLastTest } from "./run-list.mjs";

const EXAMPLE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

try {
  const named = process.argv.slice(2);
  const exported = await exportRuns(named.length > 0 ? named : readLastTest(), {
    runsRoot: join(EXAMPLE_ROOT, ".attest", "runs"),
    exportsRoot: join(EXAMPLE_ROOT, ".attest", "exports"),
    freeze: ({ runDir, outDir }) => exportFrozenRun({ runDir, outDir }),
  });
  for (const outDir of exported) console.log(outDir);
} catch (error) {
  console.error(`export: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
