import { spawn } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	statSync,
	writeSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type {
	Diagnostic,
	ProvisionedSession,
	SessionProvider,
	SessionSpec,
} from "@sageox/attest";

// HOST-side. Gives every scenario a Dokploy of its own while it runs.
//
// Scenarios run concurrently, and on one shared instance they collide: two of
// them redeploy the same probe, or two try to create the first admin on the
// one never-set-up instance. `fixture/dokploy.sh up` starts a pool of each
// kind (instance.json `pool`), and this wraps the session provider so each
// scenario LEASES one instance of the kinds it uses for its whole life. Its
// sessions get that instance's URLs and credentials as session env, which is
// all the `dokploy` executor reads; nothing in a driver or a step changes.
//
//   ready       never used by two scenarios at once; handed back as is
//   onboarding  handed out only while never set up; one a scenario used is
//               recycled (`fixture/dokploy.sh reset <name>`) before anyone
//               gets it again
//
// The lease is keyed on the scenario, not the session, so a scenario with two
// personas (Jordan and Casey) shares one instance. Which kinds a scenario uses
// is read from its compiled plan: every fixture Given calls `fixture.use`.

export interface PoolInstance {
	name: string;
	port: number;
	traefikPort: number;
	/** State dir relative to .dokploy/<project>/ ("" for the first ready instance). */
	state: string;
	seed: { demo?: { host?: string } } | null;
}

export interface InstanceRecord {
	project: string;
	version: string;
	image: string;
	ports: {
		fresh: number | null;
		onboarding: number | null;
		ready: number | null;
	};
	traefikPorts: {
		fresh: number | null;
		onboarding: number | null;
		ready: number | null;
	};
	pool: {
		fresh: PoolInstance[];
		onboarding: PoolInstance[];
		ready: PoolInstance[];
	};
}

interface Options {
	/** .dokploy/<project>/ */
	stateDir: URL;
	/** The address the session VM dials for the host. */
	host: string;
	instance: InstanceRecord;
	compiledRoot: URL;
}

type Kind = "onboarding" | "ready";

interface Lease {
	ready: PoolInstance | null;
	onboarding: PoolInstance | null;
	env: Record<string, string>;
}

// A recycle is a fresh docker-in-docker boot plus Dokploy's own install
// (about two minutes on a loaded host); ten minutes covers a queue of
// onboarding scenarios on one instance without hiding a pool that never frees.
const LEASE_WAIT_MS = 10 * 60_000;
const LEASE_POLL_MS = 1_000;
// A host-side probe of a local container answers in milliseconds; a slow one
// is an instance still booting.
const PROBE_TIMEOUT_MS = 3_000;
const E2E_ROOT = fileURLToPath(new URL("./", import.meta.url));

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function readJson<T>(file: string): T {
	return JSON.parse(readFileSync(file, "utf8")) as T;
}

/**
 * Whether an instance is still never set up: Dokploy serves /register (200)
 * only while no owner exists and redirects it (307) afterwards. Anything else
 * is an instance booting, restarting or being recycled right now.
 */
export async function setupState(
	port: number,
): Promise<"fresh" | "set-up" | "unreachable"> {
	try {
		const response = await fetch(`http://127.0.0.1:${port}/register`, {
			redirect: "manual",
			signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
		});
		if (response.status === 200) return "fresh";
		if (response.status >= 300 && response.status < 400) return "set-up";
		return "unreachable";
	} catch {
		return "unreachable";
	}
}

/** Which instance kinds each scenario (by name) uses, read from the compiled plans. */
function kindsByScenario(compiledRoot: URL): Map<string, Set<string>> {
	const found = new Map<string, Set<string>>();
	const walk = (dir: string) => {
		for (const name of readdirSync(dir)) {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) walk(path);
			else if (name.endsWith(".plan.json")) {
				const plan = readJson<{
					scenarios: {
						name: string;
						steps: {
							spec?: {
								operations?: {
									call?: { module?: string; verb?: string };
									body?: { slot?: unknown };
								}[];
							};
						}[];
					}[];
				}>(path);
				for (const scenario of plan.scenarios) {
					const slots = found.get(scenario.name) ?? new Set<string>();
					for (const step of scenario.steps) {
						for (const operation of step.spec?.operations ?? []) {
							const isUse =
								operation.call?.module === "fixture" &&
								operation.call.verb === "use";
							if (isUse && typeof operation.body?.slot === "string")
								slots.add(operation.body.slot);
						}
					}
					found.set(scenario.name, slots);
				}
			}
		}
	};
	const root = fileURLToPath(compiledRoot);
	if (existsSync(root)) walk(root);
	return found;
}

export function instancePool(
	inner: SessionProvider,
	options: Options,
): SessionProvider {
	const stateDir = fileURLToPath(options.stateDir);
	const pool = options.instance.pool;
	const busy = new Set<string>();
	const recycling = new Map<string, Promise<void>>();
	const leases = new Map<string, { lease: Promise<Lease>; refs: number }>();
	let kinds: Map<string, Set<string>> | null = null;

	function kindsFor(scenarioName: string | undefined): Set<Kind> {
		kinds ??= kindsByScenario(options.compiledRoot);
		const slots = scenarioName ? kinds.get(scenarioName) : undefined;
		const wanted = new Set<Kind>();
		if (slots?.has("onboarding")) wanted.add("onboarding");
		// `ready` unless the scenario names only the never-set-up slots: an
		// unknown scenario is safest kept off everyone else's instance.
		if (
			!slots ||
			slots.has("ready") ||
			![...slots].some((slot) => slot === "fresh" || slot === "onboarding")
		) {
			wanted.add("ready");
		}
		return wanted;
	}

	function readyEnv(instance: PoolInstance): Record<string, string> {
		const dir = join(stateDir, instance.state);
		const owner = readJson<{ email: string; password: string }>(
			join(dir, "owner.json"),
		);
		const memberFile = join(dir, "member.json");
		const member = existsSync(memberFile)
			? readJson<{ email: string; password: string }>(memberFile)
			: null;
		return {
			DOKPLOY_URL_READY: `http://${options.host}:${instance.port}`,
			DOKPLOY_TRAEFIK_URL_READY: `http://${options.host}:${instance.traefikPort}`,
			...(instance.seed?.demo?.host
				? { DOKPLOY_PROBE_HOST: instance.seed.demo.host }
				: {}),
			DOKPLOY_OWNER_EMAIL: owner.email,
			DOKPLOY_OWNER_PASSWORD: owner.password,
			...(member
				? {
						DOKPLOY_MEMBER_EMAIL: member.email,
						DOKPLOY_MEMBER_PASSWORD: member.password,
					}
				: {}),
		};
	}

	/** The first instance of `kind` nobody holds (and, for onboarding, never set up); waits for one. */
	async function take(kind: Kind, label: string): Promise<PoolInstance> {
		const deadline = Date.now() + LEASE_WAIT_MS;
		while (Date.now() < deadline) {
			for (const instance of pool[kind]) {
				if (busy.has(instance.name) || recycling.has(instance.name)) continue;
				// Claimed before the probe's await, so two sessions never both win it.
				busy.add(instance.name);
				const state =
					kind === "ready" ? "fresh" : await setupState(instance.port);
				if (state === "fresh") return instance;
				busy.delete(instance.name);
				if (state === "set-up") recycle(instance);
			}
			await sleep(LEASE_POLL_MS);
		}
		const held = pool[kind]
			.map(
				(i) =>
					`${i.name}:${busy.has(i.name) ? "in use" : recycling.has(i.name) ? "recycling" : "not ready"}`,
			)
			.join(", ");
		throw new Error(
			`no ${kind} Dokploy came free for "${label}" within ${LEASE_WAIT_MS / 60_000} min (${held}); raise DOKPLOY_${kind.toUpperCase()}_INSTANCES and run pnpm fixture:up`,
		);
	}

	// The version and image the fixture booted with, so a reset reproduces the
	// same release. A plain `attest exec` carries neither in its env, so without
	// this the reset would fall back to the default and `assert_same_version`
	// would reject it (exit 3). An override shows as image != dokploy/dokploy:<version>.
	const recycleEnv: Record<string, string> = {
		DOKPLOY_VERSION: options.instance.version,
	};
	if (
		options.instance.image !== `dokploy/dokploy:${options.instance.version}`
	) {
		recycleEnv.DOKPLOY_IMAGE = options.instance.image;
	}

	/** `fixture/dokploy.sh reset <name>` in the background; the instance is skipped until it finishes. */
	function recycle(instance: PoolInstance): void {
		if (recycling.has(instance.name)) return;
		if (!process.env.ATTEST_EXAMPLE_INVOCATION)
			mkdirSync(stateDir, { recursive: true });
		const logFile = join(stateDir, `recycle-${instance.name}.log`);
		const done = new Promise<void>((resolve) => {
			const log = openSync(logFile, "a");
			// Detached with its own log: a recycle started by the last scenario of
			// a run finishes even after this process exits.
			const child = spawn(
				join(E2E_ROOT, "fixture/dokploy.sh"),
				["reset", instance.name],
				{
					cwd: E2E_ROOT,
					env: { ...process.env, ...recycleEnv },
					detached: true,
					stdio: ["ignore", log, log],
				},
			);
			child.on("error", () => resolve());
			child.on("exit", (code) => {
				// A non-zero exit leaves the instance set-up, so `take` keeps skipping
				// it until the lease timeout. Name the failure in the log the runner
				// reads, instead of letting it look like a slow recycle.
				if (code !== 0) {
					writeSync(
						log,
						`RESET FAILED for ${instance.name}: dokploy.sh reset exited ${String(code)}\n`,
					);
				}
				resolve();
			});
			child.unref();
		});
		recycling.set(
			instance.name,
			done.finally(() => recycling.delete(instance.name)),
		);
	}

	async function acquire(spec: SessionSpec): Promise<Lease> {
		const wanted = kindsFor(spec.scenarioName);
		const label = spec.scenarioName ?? spec.sessionId;
		const ready = wanted.has("ready") ? await take("ready", label) : null;
		try {
			const onboarding = wanted.has("onboarding")
				? await take("onboarding", label)
				: null;
			return {
				ready,
				onboarding,
				env: {
					...(ready ? readyEnv(ready) : {}),
					...(onboarding
						? {
								DOKPLOY_URL_ONBOARDING: `http://${options.host}:${onboarding.port}`,
							}
						: {}),
				},
			};
		} catch (error) {
			if (ready) busy.delete(ready.name);
			throw error;
		}
	}

	async function release(lease: Lease): Promise<void> {
		if (lease.ready) busy.delete(lease.ready.name);
		if (lease.onboarding) {
			const instance = lease.onboarding;
			// Still never set up (the scenario failed before registering): reusable.
			if ((await setupState(instance.port)) === "set-up") recycle(instance);
			busy.delete(instance.name);
		}
	}

	function describe(lease: Lease): Diagnostic {
		const held = [lease.ready, lease.onboarding]
			.filter((i): i is PoolInstance => i !== null)
			.map(
				(i) => `${i.name} (UI port ${i.port}, Traefik port ${i.traefikPort})`,
			);
		return {
			severity: "info",
			code: "dokploy.instance-lease",
			message: `Dokploy instances held by this scenario: ${held.length ? held.join(", ") : "none"}`,
		};
	}

	return {
		...(inner.name !== undefined ? { name: inner.name } : {}),
		...(inner.capabilities !== undefined
			? { capabilities: inner.capabilities }
			: {}),
		...(inner.cleanup ? { cleanup: inner.cleanup.bind(inner) } : {}),
		async provision(spec: SessionSpec): Promise<ProvisionedSession> {
			const key = spec.scenarioInstanceId ?? spec.sessionId;
			let entry = leases.get(key);
			if (!entry) {
				entry = { lease: acquire(spec), refs: 0 };
				leases.set(key, entry);
			}
			entry.refs += 1;
			let returned = false;
			const letGo = async () => {
				if (returned) return;
				returned = true;
				const current = leases.get(key);
				if (!current) return;
				current.refs -= 1;
				if (current.refs > 0) return;
				leases.delete(key);
				await current.lease.then(release, () => undefined);
			};
			let lease: Lease;
			try {
				lease = await entry.lease;
			} catch (error) {
				await letGo();
				throw error;
			}
			const env: Record<string, string> = { ...(spec.env ?? {}), ...lease.env };
			let provisioned: ProvisionedSession;
			try {
				// The session browser treats only `baseUrl`'s origin as a secure
				// context, so a leased `ready` instance must become the baseUrl or the
				// same scenario behaves differently depending on which one it got.
				const baseUrl = lease.ready
					? lease.env.DOKPLOY_URL_READY
					: spec.baseUrl;
				provisioned = await inner.provision({ ...spec, baseUrl, env });
			} catch (error) {
				await letGo();
				throw error;
			}
			return {
				...provisioned,
				diagnostics: [...(provisioned.diagnostics ?? []), describe(lease)],
				async teardown() {
					try {
						await provisioned.teardown();
					} finally {
						await letGo();
					}
				},
			};
		},
	};
}
