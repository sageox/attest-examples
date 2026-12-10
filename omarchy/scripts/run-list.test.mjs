import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { expect, test } from "vitest";
import { exportRuns, readLastTest } from "./run-list.mjs";

function scratch() {
  const root = mkdtempSync(join(tmpdir(), "last-test-"));
  mkdirSync(join(root, ".attest"));
  return {
    runsRoot: join(root, "runs"),
    exportsRoot: join(root, "exports"),
    file: join(root, ".attest", "last-test.json"),
  };
}

function finishRun(runsRoot, runId) {
  mkdirSync(join(runsRoot, runId), { recursive: true });
  writeFileSync(join(runsRoot, runId, "run-report.json"), "{}");
}

const freezeInto = (frozen) => async ({ runDir, outDir }) => {
  frozen.push(runDir);
  mkdirSync(outDir, { recursive: true });
};

test("export freezes every recorded run and returns absolute directories in order", async () => {
  const { runsRoot, exportsRoot, file } = scratch();
  // The line vm/run-omarchy.sh writes, with a second run to show the order holds.
  writeFileSync(file, '{"runs": ["run_bbb-2", "run_aaa-1"]}\n');
  const runs = readLastTest(file);
  expect(runs).toEqual(["run_bbb-2", "run_aaa-1"]);
  for (const runId of runs) finishRun(runsRoot, runId);
  const frozen = [];
  const exported = await exportRuns(runs, { runsRoot, exportsRoot, freeze: freezeInto(frozen) });
  expect(frozen).toEqual(runs.map((runId) => join(runsRoot, runId)));
  expect(exported).toEqual(runs.map((runId) => join(exportsRoot, runId)));
  expect(exported.every((dir) => isAbsolute(dir))).toBe(true);
});

test("a run already exported is returned again and never rebuilt", async () => {
  const { runsRoot, exportsRoot } = scratch();
  finishRun(runsRoot, "run_aaa-1");
  finishRun(runsRoot, "run_bbb-2");
  mkdirSync(join(exportsRoot, "run_aaa-1"), { recursive: true });
  const frozen = [];
  const exported = await exportRuns(["run_aaa-1", "run_bbb-2"], {
    runsRoot,
    exportsRoot,
    freeze: freezeInto(frozen),
  });
  expect(frozen).toEqual([join(runsRoot, "run_bbb-2")]);
  expect(exported).toEqual([join(exportsRoot, "run_aaa-1"), join(exportsRoot, "run_bbb-2")]);
});

test("an unfinished run is an error, and nothing is frozen before it is found", async () => {
  const { runsRoot, exportsRoot } = scratch();
  finishRun(runsRoot, "run_aaa-1");
  mkdirSync(join(runsRoot, "run_bbb-2"), { recursive: true });
  const frozen = [];
  await expect(
    exportRuns(["run_aaa-1", "run_bbb-2"], { runsRoot, exportsRoot, freeze: freezeInto(frozen) }),
  ).rejects.toThrow(/run_bbb-2 has no run-report\.json: the run did not finish/);
  expect(frozen).toEqual([]);
});

test("with no recorded test and no run ids, export refuses instead of guessing the newest run", async () => {
  const { runsRoot, exportsRoot, file } = scratch();
  expect(() => readLastTest(file)).toThrow(/run npm test first/);
  writeFileSync(file, '{"runs": []}\n');
  await expect(
    exportRuns(readLastTest(file), { runsRoot, exportsRoot, freeze: freezeInto([]) }),
  ).rejects.toThrow(/no runs to export/);
});
