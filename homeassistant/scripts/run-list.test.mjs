import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { test } from 'node:test';
import { exportRuns, readLastTest, runIdsOf, writeLastTest } from './run-list.mjs';

const THREE_PASSES = [
  { label: 'parallel', runId: 'run_aaa-1', code: 0 },
  { label: 'restart (one at a time)', runId: 'run_bbb-2', code: 4 },
  { label: 'known failures (one at a time)', runId: 'run_ccc-3', code: 4, expectedToFail: true },
];

function scratch() {
  const root = mkdtempSync(join(tmpdir(), 'last-test-'));
  return { root, runsRoot: join(root, 'runs'), exportsRoot: join(root, 'exports'), file: join(root, '.attest', 'last-test.json') };
}

function finishRun(runsRoot, runId) {
  mkdirSync(join(runsRoot, runId), { recursive: true });
  writeFileSync(join(runsRoot, runId, 'run-report.json'), '{}');
}

test('a three-pass test records three run ids, in pass order', () => {
  const { file } = scratch();
  writeLastTest(THREE_PASSES, file);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { runs: ['run_aaa-1', 'run_bbb-2', 'run_ccc-3'] });
  assert.deepEqual(readLastTest(file), ['run_aaa-1', 'run_bbb-2', 'run_ccc-3']);
});

test('a pass with nothing to run or a failed compile contributes no run id', () => {
  const passes = [THREE_PASSES[0], { label: 'restart', runId: null, status: 'nothing to run' }, THREE_PASSES[2]];
  assert.deepEqual(runIdsOf(passes), ['run_aaa-1', 'run_ccc-3']);
});

test('export freezes every recorded run, not only the newest, and returns absolute directories in order', async () => {
  const { runsRoot, exportsRoot, file } = scratch();
  const runs = writeLastTest(THREE_PASSES, file);
  for (const runId of runs) finishRun(runsRoot, runId);
  const frozen = [];
  const exported = await exportRuns(readLastTest(file), {
    runsRoot,
    exportsRoot,
    freeze: async ({ runDir, outDir }) => {
      frozen.push(runDir);
      mkdirSync(outDir, { recursive: true });
    },
  });
  assert.deepEqual(frozen, runs.map((runId) => join(runsRoot, runId)));
  assert.deepEqual(exported, runs.map((runId) => join(exportsRoot, runId)));
  assert.ok(exported.every((dir) => isAbsolute(dir)));
});

test('a run already exported is returned again and never rebuilt', async () => {
  const { runsRoot, exportsRoot } = scratch();
  finishRun(runsRoot, 'run_aaa-1');
  finishRun(runsRoot, 'run_bbb-2');
  mkdirSync(join(exportsRoot, 'run_aaa-1'), { recursive: true });
  const frozen = [];
  const exported = await exportRuns(['run_aaa-1', 'run_bbb-2'], {
    runsRoot,
    exportsRoot,
    freeze: async ({ runDir, outDir }) => {
      frozen.push(runDir);
      mkdirSync(outDir, { recursive: true });
    },
  });
  assert.deepEqual(frozen, [join(runsRoot, 'run_bbb-2')]);
  assert.deepEqual(exported, [join(exportsRoot, 'run_aaa-1'), join(exportsRoot, 'run_bbb-2')]);
});

test('an unfinished run is an error, and nothing is frozen before it is found', async () => {
  const { runsRoot, exportsRoot } = scratch();
  finishRun(runsRoot, 'run_aaa-1');
  mkdirSync(join(runsRoot, 'run_bbb-2'), { recursive: true });
  let froze = 0;
  await assert.rejects(
    exportRuns(['run_aaa-1', 'run_bbb-2'], { runsRoot, exportsRoot, freeze: async () => void (froze += 1) }),
    /run_bbb-2 has no run-report\.json: the run did not finish/,
  );
  assert.equal(froze, 0);
});

test('with no recorded test and no run ids, export refuses instead of guessing the newest run', async () => {
  const { runsRoot, exportsRoot, file } = scratch();
  assert.throws(() => readLastTest(file), /run npm test first/);
  await assert.rejects(exportRuns([], { runsRoot, exportsRoot, freeze: async () => {} }), /no runs to export/);
});
