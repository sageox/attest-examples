import assert from "node:assert/strict";
import { execFile, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const script = fileURLToPath(new URL("./fixture-all.mjs", import.meta.url));
const fixture = fileURLToPath(
	new URL("../e2e/fixture/dokploy.sh", import.meta.url),
);

// Stop startup at the mirror, before any real installation or seed steps.
function sandbox(t) {
	const root = mkdtempSync(join(tmpdir(), "dokploy-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const id = randomUUID();
	const state = join(root, id.replaceAll("-", ""));
	const env = {
		PATH: `${root}:${process.env.PATH}`,
		ATTEST_EXAMPLE_INVOCATION: id,
		DOKPLOY_STATE_DIR: root,
		DOKPLOY_PROJECT: "manual",
	};
	writeFileSync(
		join(root, "docker"),
		`#!/bin/sh
cd "$DOKPLOY_STATE_DIR"
shift 2
echo "$*" >> calls
case "$*" in
  "info") if [ -f pause ]; then touch started; while [ -f pause ]; do sleep 0.05; done; exit 1; fi ;;
  "network inspect "*|"inspect "*) exit 1 ;;
  "run "*) touch container; exit 1 ;;
  "ps -aq "*)
    if [ -f container ]; then echo own
    elif [ -f removed ] && [ -f return ] && [ -f late ]; then echo late
    elif [ -f removed ]; then touch return
    fi ;;
  "rm -fv own") rm container; touch removed ;;
esac
exit 0
`,
		{ mode: 0o700 },
	);
	const run = (action) =>
		spawnSync(process.execPath, [script, action], { env }).status;
	const calls = () => readFileSync(join(root, "calls"), "utf8");
	return { root, state, env, run, calls };
}

async function waitFor(path) {
	for (let attempt = 0; attempt < 100; attempt++) {
		if (existsSync(path)) return;
		await sleep(50);
	}
	assert.fail("Timed out waiting for fake fixture");
}

test("partial startup drains registered resets and refuses late replacements", async (t) => {
	const { root, state, env, run, calls } = sandbox(t);
	assert.equal(run("up"), 1);
	assert.ok(existsSync(join(root, "container")));
	const label = `attest-example-dokploy.project=${env.ATTEST_EXAMPLE_INVOCATION.replaceAll("-", "")}`;
	assert.ok(calls().includes(`--label ${label}`));
	const resetEnv = {
		...env,
		DOKPLOY_PROJECT: env.ATTEST_EXAMPLE_INVOCATION.replaceAll("-", ""),
	};
	const pause = join(root, "pause");
	writeFileSync(pause, "");
	const reset = promisify(execFile)(fixture, ["reset", "onboarding-1"], {
		env: resetEnv,
		timeout: 10_000,
	}).catch((err) => err.code);
	await waitFor(join(root, "started"));
	const cleanup = promisify(execFile)(process.execPath, [script, "down"], {
		env,
		timeout: 10_000,
	});
	await waitFor(join(state, "draining"));
	assert.ok(!calls().includes("rm -fv"));
	const before = calls();
	assert.equal(
		spawnSync(fixture, ["reset", "onboarding-1"], { env: resetEnv }).status,
		1,
	);
	assert.equal(calls(), before);
	rmSync(pause);
	assert.equal(await reset, 1);
	await cleanup;
	assert.ok(calls().includes(`ps -aq --filter label=${label}\nrm -fv own`));
	assert.ok(!calls().includes("manual"));
	assert.ok(!existsSync(state));
});

test("a container returning on the second check fails cleanup and preserves state", (t) => {
	const { state, run, root } = sandbox(t);
	assert.equal(run("up"), 1);
	writeFileSync(join(root, "late"), "");
	assert.equal(run("down"), 1);
	assert.ok(existsSync(state));
});

test("an existing project is left alone even when down runs after failed up", (t) => {
	const { root, run, calls } = sandbox(t);
	writeFileSync(join(root, "container"), "");
	assert.equal(run("up"), 1);
	assert.equal(run("down"), 0);
	assert.ok(!calls().includes("rm -fv"));
	assert.ok(existsSync(join(root, "container")));
});

test("interrupted startup releases its worker before teardown", async (t) => {
	const { root, env, state } = sandbox(t);
	const pause = join(root, "pause");
	writeFileSync(pause, "");
	const startup = spawn(process.execPath, [script, "up"], {
		env,
		detached: true,
		timeout: 10_000,
	});
	const result = once(startup, "close");
	await waitFor(join(root, "started"));
	process.kill(-startup.pid, "SIGTERM");
	rmSync(pause);
	assert.deepEqual(await result, [null, "SIGTERM"]);
	await promisify(execFile)(process.execPath, [script, "down"], {
		env,
		timeout: 10_000,
	});
	assert.ok(!existsSync(state));
});
