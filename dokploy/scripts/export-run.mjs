#!/usr/bin/env node
// Freeze finished Attest runs into the exports `ox attest publish` reads.
//
//   node scripts/export-run.mjs                    # the runs of the last `pnpm run test`
//   node scripts/export-run.mjs <run-id> [...]     # specific runs
//
// An export is built from the run directory exactly as the run left it, never
// from the current checkout, so a published report describes that run and
// nothing newer. Prints one absolute export directory per line on stdout, in
// the order of the runs, and nothing else there.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exportFrozenRun } from "@sageox/attest";

import { project as PROJECT } from "./project.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const RUNS_ROOT = join(ROOT, "e2e/.attest/runs");
const EXPORTS_ROOT = join(ROOT, ".attest/exports");
const LAST_TEST = join(ROOT, ".attest/last-test.json");
// The same setting fixture/dokploy.sh takes; a relative path is relative to
// e2e/, where the fixture's package scripts run.
const STATE_ROOT = resolve(
	join(ROOT, "e2e"),
	process.env.DOKPLOY_STATE_DIR || ".dokploy",
);

function lastRuns() {
	if (!existsSync(LAST_TEST))
		throw new Error(`${LAST_TEST} is missing; run pnpm run test first`);
	const { runs } = JSON.parse(readFileSync(LAST_TEST, "utf8"));
	if (!Array.isArray(runs) || runs.length === 0)
		throw new Error(`${LAST_TEST} records no runs; run pnpm run test first`);
	return runs;
}

// The Dokploy release the run drove, from the record fixture/dokploy.sh wrote,
// so a published run names its version. Export before `pnpm run down` and
// before a reset to another version: both change or remove the record.
function dokployVersion() {
	const record = join(STATE_ROOT, PROJECT, "instance.json");
	if (!existsSync(record)) return undefined;
	const { version, image } = JSON.parse(readFileSync(record, "utf8"));
	return typeof version === "string" && version !== ""
		? { version, image }
		: undefined;
}

try {
	const runIds = process.argv.length > 2 ? process.argv.slice(2) : lastRuns();
	// Checked for every run before any is exported, so a bad ID exports nothing.
	for (const runId of runIds) {
		// A run ID becomes a path below; anything else could point outside the runs.
		if (!/^run_[A-Za-z0-9_-]+$/.test(String(runId)))
			throw new Error(`not a run ID: ${runId}`);
		if (!existsSync(join(RUNS_ROOT, runId, "run-report.json")))
			throw new Error(
				`${join(RUNS_ROOT, runId)} has no run-report.json; the run did not finish`,
			);
	}

	for (const runId of runIds) {
		const outDir = join(EXPORTS_ROOT, runId);
		// An export is frozen once; rebuilding it would let today's files leak in.
		if (!existsSync(outDir)) {
			const release = dokployVersion();
			if (
				process.env.ATTEST_EXAMPLE_INVOCATION &&
				(!release?.version || !release.image)
			)
				throw new Error("Missing Dokploy version or image for the full run");
			if (!release)
				console.error(
					`export: no Dokploy version record under ${join(STATE_ROOT, PROJECT)}; the export of ${runId} will not name its version`,
				);
			await exportFrozenRun({
				runDir: join(RUNS_ROOT, runId),
				outDir,
				extensions: release
					? { dokploy_version: release.version, dokploy_image: release.image }
					: {},
			});
		}
		console.log(outDir);
	}
} catch (error) {
	console.error(`export: ${error instanceof Error ? error.message : error}`);
	process.exit(1);
}
