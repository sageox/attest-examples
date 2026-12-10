import assert from "node:assert/strict";
import { test } from "node:test";
import { runIds } from "./run-ids.mjs";

test("takes the run this invocation reported", () => {
  const output = [
    "scenarios: 37 selected, 203 excluded (203 by tag, 0 unmatched)",
    "sessions 2",
    "run run_mxgsp411-7d8a08a35079172f: failed",
    "report /tmp/e2e/.attest/runs/run_mxgsp411-7d8a08a35079172f/run-report.json",
  ].join("\n");
  assert.deepEqual(runIds(output), ["run_mxgsp411-7d8a08a35079172f"]);
});

test("keeps several runs in the order they were reported, once each", () => {
  const output =
    "run run_b-2: passed\r\nrun run_a-1: failed\nrun run_b-2: passed\n";
  assert.deepEqual(runIds(output), ["run_b-2", "run_a-1"]);
});

test("ignores a run ID that is not a result line", () => {
  const output = [
    "report /tmp/runs/run_other-1/run-report.json",
    "  run run_indented-1: passed",
    "run run_../escape: passed",
  ].join("\n");
  assert.deepEqual(runIds(output), []);
});

test("reports nothing when the suite stopped before a run finished", () => {
  assert.deepEqual(runIds("compile failed\n"), []);
});
