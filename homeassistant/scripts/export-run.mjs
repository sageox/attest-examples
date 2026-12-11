#!/usr/bin/env node
// Freeze finished Attest runs into the exports `ox attest publish` reads.
//
//   node scripts/export-run.mjs                    # every run of the last `npm test`
//   node scripts/export-run.mjs <run-id> [...]     # the runs named
//
// A test is up to three runs (scripts/bdd.mjs), listed in
// .attest/last-test.json; all of them are frozen, in order. Each export is
// built from the run directory exactly as the run left it, never from the
// current checkout, so a published report describes that run and nothing
// newer. Stdout is one absolute export directory per line and nothing else:
// the example runner reads it line by line.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportFrozenRun } from '@sageox/attest';
import { fullProject } from './full.mjs';
import { exportRuns, readLastTest } from './run-list.mjs';

const EXAMPLE_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const RUNS_ROOT = join(EXAMPLE_ROOT, 'tests', 'bdd', '.attest', 'runs');
const EXPORTS_ROOT = join(EXAMPLE_ROOT, '.attest', 'exports');
const PROJECT = fullProject() ?? process.env.HA_PROJECT ?? 'attest-example-homeassistant';

// The HA release the runs drove, from the instance record scripts/ha.sh wrote.
// Recorded so a published red/green regression proof names its version. Run
// this right after `npm test`: a later `ha:reset` to another version would
// change the record.
function haVersion() {
  const record = join(EXAMPLE_ROOT, '.ha', PROJECT, 'instance.json');
  if (!existsSync(record)) return undefined;
  const version = JSON.parse(readFileSync(record, 'utf8')).version;
  return typeof version === 'string' && version !== '' ? version : undefined;
}

try {
  const named = process.argv.slice(2);
  const runIds = named.length > 0 ? named : readLastTest();
  const version = haVersion();
  if (!version) console.error(`export: no HA version record under .ha/${PROJECT}; the publication will not name its version`);
  const exported = await exportRuns(runIds, {
    runsRoot: RUNS_ROOT,
    exportsRoot: EXPORTS_ROOT,
    freeze: ({ runDir, outDir }) => exportFrozenRun({ runDir, outDir, extensions: version ? { ha_version: version } : {} }),
  });
  for (const outDir of exported) console.log(outDir);
} catch (error) {
  console.error(`export: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
