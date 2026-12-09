import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { detectPackageManager, markdownTable } from "../scripts/example.mjs";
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
  const fixture = makeRoot();
  mkdirSync(join(fixture.dir, ".attest"));
  writeFileSync(
    join(fixture.dir, ".attest", "last-test.json"),
    JSON.stringify({ runs: ["run_a", "run_b"] }),
  );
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
      REPO_ID,
    ]),
  );
  assert.deepEqual(order(fixture), ["export", "ox publish", "ox publish"]);
  assert.equal(result.stdout.split("\n").filter((line) => line.includes(ENTRY.sageox_team)).length, 2);
});

test("publish refuses an ox without --repo before exporting anything", () => {
  const fixture = makeRoot();
  mkdirSync(join(fixture.dir, ".attest"));
  writeFileSync(join(fixture.dir, ".attest", "last-test.json"), JSON.stringify({ runs: ["run_a"] }));
  const result = runExample(fixture, ["demo", "publish"], { FAKE_OX_HAS_REPO: "0" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /an ox release with --repo is required/);
  assert.deepEqual(calls(fixture), []);
});

test("publish refuses when no run was recorded", () => {
  const fixture = makeRoot();
  const result = runExample(fixture, ["demo", "publish"]);
  assert.equal(result.status, 1);
  assert.deepEqual(calls(fixture), []);
});

test("all runs up, test, publish, down in that order", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(order(fixture), ["up", "test", "export", "ox publish", "down"]);
});

test("all publishes a failing run, runs down, and exits with the suite's code", () => {
  const fixture = makeRoot({ behavior: { test: { exit: 3, runs: ["run_red"] } } });
  const result = runExample(fixture, ["demo", "all"]);
  assert.equal(result.status, 3);
  assert.deepEqual(order(fixture), ["up", "test", "export", "ox publish", "down"]);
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
  assert.match(result.stderr, /last-test\.json must be/);
  assert.deepEqual(order(fixture), ["up", "test", "down"]);
});

test("all still runs down when publish is refused", () => {
  const fixture = makeRoot({ behavior: { test: { runs: ["run_a"] } } });
  const result = runExample(fixture, ["demo", "all"], { FAKE_OX_HAS_REPO: "0" });
  assert.equal(result.status, 1);
  assert.deepEqual(order(fixture), ["up", "test", "down"]);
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
