import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

test("automatic teardown leaves other Omarchy runs and bundles alone", () => {
  const tmp = mkdtempSync(join(tmpdir(), "omarchy-cleanup-"));
  try {
    const mine = join(tmp, "attest-omarchy-run.mine.123");
    const other = join(tmp, "attest-omarchy-run.other.456");
    const bundle = join(tmp, "attest-omarchy-session-789");
    for (const path of [mine, other, bundle]) mkdirSync(path);
    const down = (id: string) => execFileSync("bash", ["vm/down.sh"], {
      env: { ...process.env, TMPDIR: tmp, ATTEST_EXAMPLE_INVOCATION: id },
    });
    down("mine");
    expect([mine, other, bundle].map(existsSync)).toEqual([false, true, true]);
    down("");
    expect([other, bundle].map(existsSync)).toEqual([false, false]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
