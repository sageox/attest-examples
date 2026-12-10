// The run ids of the last `npm test`, as the example runner's contract wants
// them: <example>/.attest/last-test.json, {"runs": ["run_…", …]}.
//
// `npm test` produces up to three Attest runs (parallel, restart, known
// failures). The newest run alone is only the last pass, so exporting and
// publishing go by this list, never by "the newest run".
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXAMPLE_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const LAST_TEST_FILE = join(EXAMPLE_ROOT, '.attest', 'last-test.json');

const RUN_ID = /^run_[A-Za-z0-9_-]+$/;

/** Run ids of the passes that reached `attest exec`, in the order they ran. */
export function runIdsOf(passes) {
  return passes.map((pass) => pass.runId).filter((runId) => typeof runId === 'string' && runId !== '');
}

export function writeLastTest(passes, file = LAST_TEST_FILE) {
  const runs = runIdsOf(passes);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ runs }, null, 2)}\n`);
  return runs;
}

export function readLastTest(file = LAST_TEST_FILE) {
  if (!existsSync(file)) throw new Error(`no ${file}; run npm test first, or name the run ids to export`);
  const runs = JSON.parse(readFileSync(file, 'utf8')).runs;
  if (!Array.isArray(runs) || runs.some((runId) => typeof runId !== 'string' || !RUN_ID.test(runId))) {
    throw new Error(`${file} does not hold {"runs": ["run_…", …]}`);
  }
  return runs;
}

/**
 * Freeze each run, in order, and return one absolute export directory per run.
 * Every run is checked before any is frozen, so an unfinished run fails the
 * whole call instead of leaving a partial set that reads as a full one.
 * `freeze({ runDir, outDir })` is Attest's exportFrozenRun with this suite's
 * extensions; a run that already has an export is returned again, not rebuilt,
 * because rebuilding would let files newer than the run into it.
 */
export async function exportRuns(runIds, { runsRoot, exportsRoot, freeze }) {
  if (runIds.length === 0) throw new Error('no runs to export: the last npm test produced none');
  for (const runId of runIds) {
    if (!RUN_ID.test(runId)) throw new Error(`"${runId}" is not a run id`);
    const report = join(runsRoot, runId, 'run-report.json');
    if (!existsSync(report)) throw new Error(`${join(runsRoot, runId)} has no run-report.json: the run did not finish`);
  }
  const exported = [];
  for (const runId of runIds) {
    const outDir = resolve(exportsRoot, runId);
    if (!existsSync(outDir)) await freeze({ runDir: join(runsRoot, runId), outDir });
    exported.push(outDir);
  }
  return exported;
}
