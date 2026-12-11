import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { detectPackageManager, markdownTable, wastelandCheckpoint } from "../scripts/example.mjs";
import { coverage, verifyExport } from "../scripts/evidence.mjs";
import { calls, ENTRY, makeRoot, order, REPO_ID, runExample } from "./helpers.mjs";

test("the packageManager field selects pnpm, anything else npm", () => {
  assert.equal(detectPackageManager({ packageManager: "pnpm@10.25.0" }), "pnpm");
  assert.equal(detectPackageManager({ packageManager: "yarn@4.5.0" }), "npm");
  assert.equal(detectPackageManager({}), "npm");
});

test("test forwards extra arguments to the suite and returns its exit code", () => {
  const fixture = makeRoot({ behavior: { test: { exit: 4 } } });
  const result = runExample(fixture, ["demo", "test", "--tags", "@smoke"]);
  assert.equal(result.status, 4);
  assert.deepEqual(calls(fixture), [
    { tool: "script", script: "test", args: ["--tags", "@smoke"] },
  ]);
});

test("publish uploads each exported run once, to the mapped repository", () => {
  const fixture = makeRoot({behavior:{test:{runs:["run_a","run_b"]}}});
  runExample(fixture, ["demo", "test"]);
  const result = runExample(fixture, ["demo", "publish"]);
  assert.equal(result.status, 0, result.stderr);
  const uploads = calls(fixture).filter((call) => call.tool === "ox");
  assert.deepEqual(
    uploads.map((call) => call.args),
    ["run_a", "run_b"].map((run) => [
      "attest",
      "publish",
      "--from",
      join(fixture.dir, ".attest", "exports", run),
      "--out",
      join(fixture.dir, ".attest", "publications", run),
      "--repo",
      REPO_ID, "--json", "--timeout", "10m",
    ]),
  );
  assert.deepEqual(order(fixture), ["test", "export", "ox publish", "ox publish"]);
  assert.equal(result.stdout.split("\n").filter((line) => line.includes(ENTRY.sageox_team)).length, 1);
});

test("publish refuses an ox without --repo before exporting anything", () => {
  const fixture = makeRoot();
  mkdirSync(join(fixture.dir, ".attest"));
  writeFileSync(join(fixture.dir, ".attest", "last-test.json"), JSON.stringify({ runs: ["run_a"] }));
  const result = runExample(fixture, ["demo", "publish"], { FAKE_OX_HAS_REPO: "0" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /ox attest publish --repo/);
  assert.deepEqual(calls(fixture), []);
});

test("publish refuses when no run was recorded", () => {
  const fixture = makeRoot();
  const result = runExample(fixture, ["demo", "publish"]);
  assert.equal(result.status, 1);
  assert.deepEqual(calls(fixture), []);
});

test("all runs up, test, export, down, publish in that order", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(order(fixture), ["up", "test", "export", "down", "ox publish"]);
});

test("all publishes a failing run, runs down, and exits with the suite's code", () => {
  const fixture = makeRoot({ behavior: { test: { exit: 3, runs: ["run_red"] } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 3);
  assert.deepEqual(order(fixture), ["up", "test", "export", "down", "ox publish"]);
});

test("all does not publish when no run finished, and ignores an earlier run", () => {
  const fixture = makeRoot({ behavior: { test: { exit: 1 } } });
  mkdirSync(join(fixture.dir, ".attest"));
  const stale = join(fixture.dir, ".attest", "last-test.json");
  writeFileSync(stale, JSON.stringify({ runs: ["run_old"] }));
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 1);
  assert.deepEqual(order(fixture), ["up", "test", "down"]);
  assert.equal(existsSync(stale), false);
});

test("all runs down and fails when test leaves a cut-off run record", () => {
  const fixture = makeRoot({ behavior: { test: { truncated: true } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /last-test\.json/);
  assert.deepEqual(order(fixture), ["up", "test", "down"]);
});

test("all checks the CLI before starting the fixture", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
  const result = runExample(fixture, ["demo", "all"], { FAKE_OX_HAS_REPO: "0" });
  assert.equal(result.status, 1);
  assert.deepEqual(order(fixture), []);
});

test("all skips test when up fails, and still runs down", () => {
  const fixture = makeRoot({ behavior: { up: { exit: 5 } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 5);
  assert.deepEqual(order(fixture), ["up", "down"]);
});

test("an unknown example is refused and the valid ones are named", () => {
  const fixture = makeRoot();
  const result = runExample(fixture, ["nope", "up"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown example "nope"\. Examples: demo/);
  assert.deepEqual(calls(fixture), []);
});

test("an unknown command is refused and the valid ones are named", () => {
  const fixture = makeRoot();
  const result = runExample(fixture, ["demo", "deploy"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Commands: install, up, down, check, test, export, publish, all/);
  assert.deepEqual(calls(fixture), []);
});

test("list prints one row per example, as text and as a Markdown table", () => {
  const fixture = makeRoot();
  const text = runExample(fixture, ["list"]).stdout.trim().split("\n");
  assert.deepEqual(text[1].split(/\s{2,}/), ["demo", ENTRY.tests, ENTRY.sageox_team]);
  const markdown = runExample(fixture, ["list", "--markdown"]).stdout.trim();
  assert.equal(markdown, markdownTable({ demo: ENTRY }));
  assert.equal(
    markdown.split("\n")[2],
    "| [`demo`](demo/) | [example-org/example-app](https://github.com/example-org/example-app) | [sageox.ai/team/example-app](https://sageox.ai/team/example-app) | `./example demo all` |",
  );
});

test("invalid targets, signed-out sessions and exclusions stop before setup", () => {
  const bad = makeRoot({ mapping: { demo: { ...ENTRY, sageox_repo_id: "" } } });
  assert.equal(runExample(bad, ["demo", "all"]).status, 1);
  assert.deepEqual(order(bad), []);
  const fixture = makeRoot();
  for (const env of [
    { LOGGED_OUT: "1" }, { OX_HOST: "elsewhere.test" },
    { ATTEST_EXCLUDE_TAGS: "@skip" }, { ATTEST_EXCLUDE_SIDECARS: "service" },
  ]) {
    assert.equal(runExample(fixture, ["demo", "all"], env).status, 1);
  }
  assert.deepEqual(order(fixture), []);
});

test("missing dependencies give the install command before up", () => {
  const fixture = makeRoot({ packageJson: { dependencies: { "@sageox/attest": "0.3.0" } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /\.\/example demo install/);
  assert.deepEqual(order(fixture), []);
});

test("a successful test with missing, duplicate or incomplete evidence still fails", () => {
  for (const test of [{}, { runs: [] }, { runs: ["run_a", "run_a"] }, { runs: ["run_a"], incomplete: true }]) {
    const fixture = makeRoot({ behavior: { test } });
    const result = runExample(fixture, ["demo", "all"]);
    assert.equal(result.status, 1);
    assert.deepEqual(order(fixture), ["up", "test", "down"]);
    assert.equal(runExample(fixture, ["demo", "publish"]).status, 1);
  }
});

test("a mismatched export prevents publication and still tears down", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] }, export: { wrongId: "run_b" } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 1);
  assert.deepEqual(order(fixture), ["up", "test", "export", "down"]);
});

test("cleanup failure remains visible even when frozen results publish", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] }, down: { exit: 8 } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 8);
  assert.match(result.stdout, /Cleanup failed/);
  assert.match(result.stdout, /1 of 1 published/);
});

test("retry resumes the second of three uploads without refreezing or repeating the first", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a", "run_b", "run_c"] } } });
  const result = runExample(fixture, ["demo", "all"], { TIMEOUT_RUN: "run_b" });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /1 of 3 published/);
  assert.match(result.stderr, /\.\/example demo publish/);
  assert.match(result.stderr, /Timed out/);
  assert.match(result.stderr, /Not attempted: run_c/);
  for (const run of ["run_b", "run_c"]) {
    const line = result.stderr.split("\n").find((s) => s.startsWith("ox attest publish") && s.includes(run));
    assert.ok(line.includes(`--from ${fixture.dir}/.attest/exports/${run}`));
    assert.ok(line.includes(`--out ${fixture.dir}/.attest/publications/${run} --repo ${REPO_ID}`));
  }
  const retry = runExample(fixture, ["demo", "publish"]);
  assert.equal(retry.status, 0, retry.stderr);
  assert.match(retry.stdout, /3 of 3 published/);
  const uploads = calls(fixture).filter((call) => call.tool === "ox");
  assert.deepEqual(uploads[1], uploads[2]);
  assert.deepEqual(order(fixture), ["up", "test", "export", "down", ...Array(4).fill("ox publish")]);
});

test("retry refuses a changed repo and a second test cannot reuse previous run IDs", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
  runExample(fixture, ["demo", "all"], { TIMEOUT_RUN: "run_a" });
  const changed = { ...ENTRY, sageox_repo_id: REPO_ID.replace("0123", "4321") };
  writeFileSync(join(fixture.root, "examples.json"), JSON.stringify({ demo: changed }));
  assert.match(runExample(fixture, ["demo", "publish"]).stderr, /target or run list changed/);
  assert.match(runExample(fixture, ["demo", "all"]).stderr, /pre-existing run/);
  assert.equal(order(fixture).filter((step) => step === "ox publish").length, 1);
});

test("rejected and deleted uploads are terminal, a zero exit alone is insufficient", () => {
  for (const status of ["rejected", "deleted", "processing"]) {
    const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
    const result = runExample(fixture, ["demo", "all"], { PUBLISH_STATUS: status });
    assert.equal(result.status, status === "rejected" ? 3 : 1);
    assert.match(result.stdout, /0 of 1 published/);
    if (status !== "processing") assert.match(result.stderr, /Do not retry/);
  }
});

test("only bare all uses paired lifecycle scripts and a fresh invocation ID", () => {
  const names = ["up", "down", "up:all", "down:all", "test", "export"];
  const scripts = Object.fromEntries(names.map((name) => [name, `node fixture.mjs ${name}`]));
  for (const args of [[], ["--tag", "@control"]]) {
    const fixture = makeRoot({ packageJson: { scripts }, behavior: { test: { runs: ["run_a"] } } });
    const result = runExample(fixture, ["demo", "all", ...args], { ATTEST_EXAMPLE_INVOCATION: "stale" });
    assert.equal(result.status, 0, result.stderr);
    const suffix = args.length ? "" : ":all";
    assert.deepEqual(order(fixture), ["up" + suffix, "test", "export", "down" + suffix, "ox publish"]);
    const scriptsCalled = calls(fixture).filter((call) => call.tool === "script");
    assert.deepEqual(scriptsCalled[1].args, args);
    const ids = new Set(scriptsCalled.map((call) => call.invocation));
    assert.equal(ids.size, 1);
    if (args.length) {
      assert.match(result.stdout, /partial/i);
      assert.ok(ids.has(undefined));
    } else {
      assert.match(scriptsCalled[0].invocation, /^[0-9a-f-]{36}$/);
    }
  }
});

test("interruption stops the suite, tears down and releases the lock", () => {
  const fixture = makeRoot({ behavior: { test: { interrupt: true } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 143);
  assert.deepEqual(order(fixture), ["up", "test", "down"]);
  assert.equal(existsSync(join(fixture.dir, ".attest", "example.lock")), false);
});

test("Home Assistant needs all three passes in order with the right case identities", () => {
  const dir = join(makeRoot().root, "homeassistant");
  const state = join(dir, "tests/bdd/.attest");
  const runs = ["run_parallel", "run_restart", "run_finding"];
  const scenarios = [[], ["@restart"], ["@finding"]].map((merged, i) => ({
    tags: { merged }, scenarioInstanceId: "case_" + i, rows: [], status: { kind: "compiled" },
  }));
  const write = (path, data) => writeFileSync(path, JSON.stringify(data));
  const record = (ids) => write(join(state, "last-bdd.json"), { passes: ids.map((runId) => ({ runId })) });
  for (const [i, runId] of runs.entries()) {
    const path = join(state, "runs", runId);
    mkdirSync(path, { recursive: true });
    write(join(path, "corpus-snapshot.json"), { runId, corpusHash: "hash", features: [{ scenarios }] });
    write(join(path, "run-report.json"), {
      runId, finalizeStatus: "passed",
      scenarios: [{ scenarioInstanceId: "case_" + i, report: { outcome: "passed" } }],
    });
  }
  const partial = runs.slice(0, 2);
  record(partial);
  assert.throws(() => coverage(dir, partial, true), /Incomplete/);
  record(runs);
  assert.equal(coverage(dir, runs, true).length, 3);
  const reversed = runs.toReversed();
  assert.throws(() => coverage(dir, reversed, true), /mismatched/);
  record(reversed);
  assert.throws(() => coverage(dir, reversed, true), /unexpected/);
});

test("Wasteland uses its pinned browser image when installed, with explicit overrides first", () => {
  const images = new Set(["attest-base", "attest-base-0-3-0"]);
  assert.equal(wastelandCheckpoint("0.3.0", images), "attest-base-0-3-0");
  assert.equal(wastelandCheckpoint("0.3.0", images, "custom"), "custom");
  assert.equal(wastelandCheckpoint("0.3.1", images), "attest-base");
});

test("access errors give an actionable reason without forwarding server text", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
  const result = runExample(fixture, ["demo", "all"], { DENY_UPLOAD: "1" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Access denied.*admin role/);
  assert.doesNotMatch(result.stderr + result.stdout, /private server detail/);
});

// Projection of an Attest 0.3.0 Omarchy run, limited to the theme outline
// and fields the runner reads. The run ID and corpus hash are placeholders.
test("a real outline matches the report and frozen pages, a missing row fails", () => {
  const { dir } = makeRoot();
  const { snapshot, report, exported } = JSON.parse(readFileSync(
    new URL("./fixtures/omarchy-outline.json", import.meta.url), "utf8"));
  const id = report.runId;
  const path = join(dir, ".attest/runs", id);
  const out = join(dir, ".attest/exports", id);
  mkdirSync(path, { recursive: true });
  mkdirSync(join(out, "report/scenarios"), { recursive: true });
  for (const row of exported.outcomes) writeFileSync(join(out, row.evidence_entrypoint), "page");
  writeFileSync(join(out, "run.json"), JSON.stringify(exported));
  writeFileSync(join(path, "corpus-snapshot.json"), JSON.stringify(snapshot));
  const record = () => writeFileSync(join(path, "run-report.json"), JSON.stringify(report));
  record();
  const [result] = coverage(dir, [id], true);
  assert.equal(result.cases.size, 4);
  assert.equal(verifyExport(dir, result, true), out);
  report.scenarios.pop();
  record();
  assert.throws(() => coverage(dir, [id], true), /Incomplete case coverage/);
});
