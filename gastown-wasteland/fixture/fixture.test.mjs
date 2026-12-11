import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("all leaves an existing Wasteland fixture alone, even on startup failure", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "wasteland-owner-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = join(dir, "fixture/fixture.mjs");
  mkdirSync(join(dir, "fixture"));
  copyFileSync(new URL("./fixture.mjs", import.meta.url), script);
  const record = join(dir, ".gastown/run/fixture.json");
  mkdirSync(join(dir, ".gastown/run"), { recursive: true });
  writeFileSync(record, JSON.stringify({ pids: {} }));
  const run = (command, invocation) => spawnSync(process.execPath, [script, command], {
    env: { ...process.env, ATTEST_EXAMPLE_INVOCATION: invocation }, encoding: "utf8",
  });
  assert.match(run("up", "new").stderr, /another fixture exists/);
  assert.equal(run("down", "new").status, 0);
  assert.ok(existsSync(record));
  writeFileSync(record, JSON.stringify({ invocation: "new", pids: {} }));
  assert.equal(run("down", "new").status, 0);
  assert.ok(!existsSync(record));
});
