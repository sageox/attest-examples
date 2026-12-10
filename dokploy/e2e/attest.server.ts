import { existsSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
	createAttestApp,
	defineExecutor,
	webExecutor,
	webSurface,
} from "@sageox/attest";
import { shuruProvider } from "@sageox/attest/backends/shuru";

import type { DokployAction } from "./executors/dokploy.js";
import { type InstanceRecord, instancePool } from "./instance-pool.js";

// HOST-side, loaded before every compile, verify and exec. It only reads what
// `fixture/dokploy.sh up` recorded under .dokploy/<project>/, so compiling
// works with nothing running; exec needs the fixture up first.

const project = process.env.DOKPLOY_PROJECT ?? "e2e";
// The same setting fixture/dokploy.sh takes; a relative path is relative to
// this directory, where the fixture's package scripts run.
const stateRoot = resolve(
	fileURLToPath(new URL("./", import.meta.url)),
	process.env.DOKPLOY_STATE_DIR || ".dokploy",
);
const stateDir = pathToFileURL(`${join(stateRoot, project)}/`);

function readJson<T>(name: string): T | undefined {
	const file = new URL(name, stateDir);
	return existsSync(file)
		? (JSON.parse(readFileSync(file, "utf8")) as T)
		: undefined;
}

const instance = readJson<InstanceRecord>("instance.json");

// Inside the session microVM, localhost is the VM itself, so the browser must
// dial the HOST at an address the VM can route to. en0 first: on a Mac the
// first "external" interface is often a VM bridge or VPN tunnel instead.
function hostAddress(): string {
	if (process.env.DOKPLOY_HOST) return process.env.DOKPLOY_HOST;
	const interfaces = networkInterfaces();
	const ordered = [
		...(interfaces.en0 ? [["en0", interfaces.en0] as const] : []),
		...Object.entries(interfaces),
	];
	for (const [, addresses] of ordered) {
		const address = addresses?.find(
			(entry) => entry.family === "IPv4" && !entry.internal,
		);
		if (address) return address.address;
	}
	return "localhost";
}

const host = hostAddress();
const freshPort = instance?.pool.fresh[0]?.port ?? 3100;
const readyPort = instance?.pool.ready[0]?.port ?? 3110;

const app = createAttestApp({
	project: {
		name: "dokploy-e2e",
		acceptanceRoot: new URL("./acceptance/", import.meta.url),
		features: "features/**/*.feature",
		businessActions: "business-actions/**/*.md",
		verifications: "verifications/**/*.md",
		compiledRoot: "compiled",
	},
	compiler: {
		excludedTags: [
			"@pending",
			"@wip",
			...(process.env.ATTEST_EXCLUDE_TAGS
				? process.env.ATTEST_EXCLUDE_TAGS.split(",")
						.map((tag) => tag.trim())
						.filter(Boolean)
				: []),
		],
		phaseBuckets: { Given: "fast", When: "primary", Then: "verification" },
		ambiguity: "fail",
		requireFreshBeforeExpand: true,
		runSpecVersion: 2,
	},
	personas: "personas.md",
	evidence: { runsRoot: ".attest/runs", cacheRoot: ".attest/cache" },
	session: {
		baseUrl: `http://${host}:${readyPort}`,
		// Shuru forwards only these named variables into the session, where only
		// executors read them (executors/dokploy.ts). Passwords ride as env, not
		// as Shuru secrets: secret substitution happens in TLS requests to named
		// hosts, and Dokploy here is plain HTTP. They are per-run credentials for
		// a disposable instance; Attest masks session env values in evidence.
		env: {
			DOKPLOY_URL_FRESH: `http://${host}:${freshPort}`,
			...(instance ? { DOKPLOY_VERSION: instance.version } : {}),
		},
		// Plain-HTTP SUT on a LAN address: Shuru's per-host allowlist matches TLS
		// SNI and cannot admit it. Allow-all is recorded in every run report.
		allowAllHosts: true,
		secretNames: ["ANTHROPIC_API_KEY"],
	},
});

const web = app.registerSurface(webSurface);
app.registerDrivers({
	surface: web,
	root: new URL("./acceptance/drivers/web/", import.meta.url),
});

// The shipped scenarios are deterministic (no act/extract) and spend no
// tokens, but Attest refuses a real-browser run whose web executor names no
// model, so one is declared for scenarios that later need it.
app.registerExecutor(webExecutor, { model: "anthropic/claude-sonnet-5" });

app.registerExecutor(
	defineExecutor({
		id: "dokploy",
		defaults: {},
		actions: Object.fromEntries(
			(
				["slot", "account", "typeSecret", "insertText", "selectAll"] as const
			).map((kind) => [
				kind,
				(): DokployAction => ({ executor: "dokploy", kind, payload: {} }),
			]),
		),
		runtime: {
			module: "./executors/dokploy.js",
			exportName: "createDokployExecutor",
		},
	}),
);

const sessions = shuruProvider({
	secrets: {
		ANTHROPIC_API_KEY: {
			env: "ANTHROPIC_API_KEY",
			hosts: ["api.anthropic.com"],
		},
	},
});
app.useSessionProvider(
	instance
		? instancePool(sessions, {
				stateDir,
				host,
				instance,
				compiledRoot: new URL("./acceptance/compiled/", import.meta.url),
			})
		: sessions,
);

export default app;
