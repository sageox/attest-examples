import { execFileSync, spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readdirSync,
	renameSync,
	rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { project } from "./project.mjs";

if (!process.env.ATTEST_EXAMPLE_INVOCATION)
	throw new Error("Use ./example dokploy all");

const cwd = fileURLToPath(new URL("../e2e/", import.meta.url));
const state = resolve(
	cwd,
	process.env.DOKPLOY_STATE_DIR || ".dokploy",
	project,
);
const workers = join(state, "workers");
const draining = join(state, "draining");
const prefix = "attest-example-dokploy";
const context = process.env.DOKPLOY_DOCKER_CONTEXT || "colima";

function docker(...args) {
	return execFileSync("docker", ["--context", context, ...args], {
		encoding: "utf8",
		timeout: 30_000,
		killSignal: "SIGKILL",
		stdio: ["ignore", "pipe", "ignore"],
	})
		.trim()
		.split(/\s+/)
		.filter(Boolean);
}

const resources = [
	{ list: ["ps", "-aq"], remove: ["rm", "-fv"] },
	{ list: ["volume", "ls", "-q"], remove: ["volume", "rm"] },
	{ list: ["network", "ls", "-q"], remove: ["network", "rm"] },
];
const owned = (list) =>
	docker(...list, "--filter", `label=${prefix}.project=${project}`);

function up() {
	for (const { list } of resources) {
		if (
			owned(list).length ||
			docker(...list, "--filter", `name=${prefix}-${project}-`).length
		)
			throw new Error("Refusing to adopt existing Docker resources");
	}
	mkdirSync(join(state, ".."), { recursive: true });
	mkdirSync(state, { mode: 0o700 });
	mkdirSync(workers);
	const result = spawnSync("fixture/dokploy.sh", ["up"], {
		cwd,
		env: { ...process.env, DOKPLOY_PROJECT: project },
		stdio: "inherit",
	});
	process.exitCode = result.status ?? 1;
}

async function down() {
	if (existsSync(workers)) renameSync(workers, draining);
	if (!existsSync(draining)) return; // Startup failed before claiming this project.
	const deadline = Date.now() + 10 * 60_000;
	while (readdirSync(draining).length) {
		if (Date.now() >= deadline)
			throw new Error(`Timed out waiting for ${project} fixture workers`);
		await sleep(500);
	}
	for (const { list, remove } of resources) {
		const ids = owned(list);
		if (ids.length) docker(...remove, ...ids);
	}
	for (const delay of [0, 2000]) {
		await sleep(delay);
		if (resources.some(({ list }) => owned(list).length))
			throw new Error(`Docker resources remain or returned for ${project}`);
	}
	rmSync(state, { recursive: true });
}

if (process.argv[2] === "up") up();
else if (process.argv[2] === "down") await down();
else throw new Error("Expected up or down");
