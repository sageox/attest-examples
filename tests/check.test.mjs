import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { checkMapping, checkReadme } from "../scripts/check.mjs";
import { ENTRY, makeRoot, repo } from "./helpers.mjs";

test("this repository's mapping, directories and README agree", () => {
  assert.deepEqual(checkMapping(repo), []);
  assert.deepEqual(checkReadme(repo), []);
});

test("a mapped directory with the five scripts passes", () => {
  assert.deepEqual(checkMapping(makeRoot().root), []);
});

test("a mapped example without a directory is reported", () => {
  const { root } = makeRoot({ mapping: { demo: ENTRY, ghost: ENTRY } });
  assert.deepEqual(checkMapping(root), [
    "ghost: examples.json lists it, but ghost/package.json does not exist",
  ]);
});

test("a missing contract script is reported", () => {
  const { root } = makeRoot({ packageJson: { scripts: { up: "true", down: "true" } } });
  assert.deepEqual(checkMapping(root), [
    'demo: package.json has no "check" script',
    'demo: package.json has no "test" script',
    'demo: package.json has no "export" script',
  ]);
});

test("a top-level package without a mapping entry is reported", () => {
  const { root } = makeRoot();
  mkdirSync(join(root, "stray"));
  writeFileSync(join(root, "stray", "package.json"), "{}");
  assert.deepEqual(checkMapping(root), ["stray: has a package.json but no entry in examples.json"]);
});

test("entries that do not match the schema are reported", () => {
  const { root } = makeRoot({
    mapping: {
      demo: { tests: "example-org/example-app", sageox_team: "http://elsewhere.test/x", extra: 1 },
    },
  });
  assert.deepEqual(checkMapping(root), [
    'examples.json.demo: missing "sageox_repo_id"',
    'examples.json.demo.sageox_team: "http://elsewhere.test/x" does not match ^https://sageox\\.ai/team/[a-z0-9_-]+$',
    "examples.json.demo.extra: unknown key",
  ]);
});

test("an entry key named like an Object.prototype member is still unknown", () => {
  const { root } = makeRoot({ mapping: { demo: { ...ENTRY, constructor: "x" } } });
  assert.deepEqual(checkMapping(root), ["examples.json.demo.constructor: unknown key"]);
});

test("a stale README table is reported, and --write regenerates it", () => {
  const { root } = makeRoot();
  const readme = join(root, "README.md");
  writeFileSync(readme, "# Title\n\n<!-- examples:start -->\nold\n<!-- examples:end -->\n\nTail\n");
  assert.equal(checkReadme(root).length, 1);
  assert.deepEqual(checkReadme(root, { write: true }), []);
  assert.deepEqual(checkReadme(root), []);
  const text = readFileSync(readme, "utf8");
  assert.ok(text.startsWith("# Title\n\n<!-- examples:start -->\n| Example |"));
  assert.ok(text.endsWith("<!-- examples:end -->\n\nTail\n"));
});

test("a README without the markers is reported", () => {
  const { root } = makeRoot();
  writeFileSync(join(root, "README.md"), "# Title\n");
  assert.equal(checkReadme(root).length, 1);
});
