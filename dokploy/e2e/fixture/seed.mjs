#!/usr/bin/env node
// Drives a running Dokploy over its own HTTP API: `probe` tells a never-set-up
// instance from a set-up one, `ready` creates the first admin (Jordan), the
// demo project and Casey, a member without admin rights.
import { randomBytes } from "node:crypto";
import {
	chmodSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { parseArgs } from "node:util";

// The probe app shows scenarios what its process really sees: /env.txt is its
// environment at start, and anything mounted under /www/files is served as is.
const PROBE_IMAGE = "busybox:1.37";
const PROBE_SCRIPT =
	"mkdir -p /www/files && env | sort > /www/env.txt && exec httpd -f -p 80 -h /www";

const REQUEST_TIMEOUT_MS = 30_000;
// Pulling postgres and the probe image into a fresh Docker daemon dominates the wait.
const DEPLOY_TIMEOUT_MS = 8 * 60_000;
const POLL_MS = 2_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (message) => console.error(`seed: ${message}`);
const randomSecret = () => randomBytes(18).toString("base64url");

class Session {
	constructor(baseUrl) {
		this.baseUrl = baseUrl;
		this.cookies = new Map();
	}

	async request(path, { method = "GET", body, headers = {} } = {}) {
		const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
		const response = await fetch(new URL(path, this.baseUrl), {
			method,
			headers: {
				// better-auth rejects a state-changing request without an Origin.
				origin: this.baseUrl,
				...(body === undefined ? {} : { "content-type": "application/json" }),
				...(cookie ? { cookie } : {}),
				...headers,
			},
			body: body === undefined ? undefined : JSON.stringify(body),
			redirect: "manual",
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		});
		for (const header of response.headers.getSetCookie()) {
			const [pair] = header.split(";");
			const at = pair.indexOf("=");
			this.cookies.set(pair.slice(0, at).trim(), pair.slice(at + 1).trim());
		}
		return response;
	}

	async auth(path, body, headers) {
		const response = await this.request(`/api/auth/${path}`, {
			method: "POST",
			body,
			headers,
		});
		if (!response.ok) {
			throw new Error(
				`${path} failed: ${response.status} ${await response.text()}`,
			);
		}
		return response.json();
	}

	async trpc(procedure, input, { query = false } = {}) {
		const response = query
			? await this.request(
					`/api/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`,
				)
			: await this.request(`/api/trpc/${procedure}`, {
					method: "POST",
					body: { json: input },
				});
		const payload = await response.json().catch(() => null);
		if (!response.ok || !payload?.result) {
			const message = payload?.error?.json?.message ?? response.statusText;
			throw new Error(`${procedure} failed: ${response.status} ${message}`);
		}
		return payload.result.data.json;
	}
}

async function waitFor(description, check, timeoutMs) {
	const deadline = Date.now() + timeoutMs;
	let last = "no answer";
	while (Date.now() < deadline) {
		try {
			const outcome = await check();
			if (outcome.ok) return outcome.value;
			last = outcome.detail;
		} catch (error) {
			last = error.message;
		}
		await sleep(POLL_MS);
	}
	throw new Error(
		`${description} not ready after ${timeoutMs / 1000}s: ${last}`,
	);
}

async function probe(url) {
	try {
		const response = await new Session(url).request("/register");
		if (response.status === 200) return "fresh";
		if (response.status >= 300 && response.status < 400) return "set-up";
		return "unreachable";
	} catch {
		return "unreachable";
	}
}

// fetch cannot be trusted to send a custom Host header, and the Host header is
// the whole point of reaching an app through Traefik.
function getThroughTraefik(port, host, path = "/") {
	return new Promise((resolve, reject) => {
		const request = http.get(
			{ host: "127.0.0.1", port, path, headers: { host }, timeout: 10_000 },
			(response) => {
				let text = "";
				response.on("data", (chunk) => {
					text += chunk;
				});
				response.on("end", () =>
					resolve({ status: response.statusCode, text }),
				);
			},
		);
		request.on("timeout", () => request.destroy(new Error("timed out")));
		request.on("error", reject);
	});
}

async function waitForDone(session, procedure, idKey, id, label) {
	await waitFor(
		`${label} status done`,
		async () => {
			const resource = await session.trpc(
				procedure,
				{ [idKey]: id },
				{ query: true },
			);
			return {
				ok: resource.applicationStatus === "done",
				detail: resource.applicationStatus,
			};
		},
		DEPLOY_TIMEOUT_MS,
	);
}

async function createDemoProject(session, { traefikPort, demoHost }) {
	const created = await session.trpc("project.create", {
		name: "Demo",
		description: "Demo project for end-to-end scenarios",
	});
	const projectId = created.project.projectId;
	const environmentId = created.environment.environmentId;

	const postgres = await session.trpc("postgres.create", {
		name: "demo-db",
		appName: "demo-db",
		databaseName: "demo",
		databaseUser: "demo",
		databasePassword: randomSecret(),
		dockerImage: "postgres:16",
		environmentId,
	});
	// deploy creates the Swarm service; start only scales an existing one.
	await session.trpc("postgres.deploy", { postgresId: postgres.postgresId });

	const application = await session.trpc("application.create", {
		name: "probe",
		appName: "demo-probe",
		environmentId,
	});
	const applicationId = application.applicationId;
	await session.trpc("application.saveDockerProvider", {
		applicationId,
		dockerImage: PROBE_IMAGE,
		username: "",
		password: "",
		registryUrl: "",
	});
	// Dokploy splits `command` on spaces, so the script rides in `args`.
	await session.trpc("application.update", {
		applicationId,
		command: "sh",
		args: ["-c", PROBE_SCRIPT],
	});
	await session.trpc("domain.create", {
		host: demoHost,
		port: 80,
		https: false,
		certificateType: "none",
		domainType: "application",
		applicationId,
	});
	await session.trpc("application.deploy", { applicationId });

	await waitForDone(
		session,
		"postgres.one",
		"postgresId",
		postgres.postgresId,
		"postgres",
	);
	await waitForDone(
		session,
		"application.one",
		"applicationId",
		applicationId,
		"probe",
	);

	await waitFor(
		"probe through Traefik",
		async () => {
			const { status, text } = await getThroughTraefik(
				traefikPort,
				demoHost,
				"/env.txt",
			);
			return {
				ok: status === 200 && text.includes("HOSTNAME="),
				detail: `HTTP ${status}`,
			};
		},
		60_000,
	);

	return {
		projectId,
		environmentId,
		postgresId: postgres.postgresId,
		applicationId,
		host: demoHost,
	};
}

async function addMember(owner, { url, email, password, name }) {
	const invitation = await owner.trpc("organization.inviteMember", {
		email,
		role: "member",
	});
	const casey = new Session(url);
	// Sign-up is closed once an admin exists; the invitation id is the pass.
	await casey.auth(
		"sign-up/email",
		{ email, password, name, lastName: "Member" },
		{ "x-dokploy-token": invitation.id },
	);
	await casey.auth("organization/accept-invitation", {
		invitationId: invitation.id,
	});
}

function writeSecret(path, value) {
	writeFileSync(path, `${JSON.stringify(value, null, "\t")}\n`, {
		mode: 0o600,
	});
	chmodSync(path, 0o600);
}

async function seedReady({ url, traefikPort, stateDir, publicHost }) {
	const suffix = randomBytes(4).toString("hex");
	const owner = {
		name: "Jordan",
		lastName: "Owner",
		email: `jordan-${suffix}@dokploy.test`,
		password: randomSecret(),
	};
	const member = {
		name: "Casey",
		lastName: "Member",
		email: `casey-${suffix}@dokploy.test`,
		password: randomSecret(),
	};

	const session = new Session(url);
	await session.auth("sign-up/email", owner);
	if (
		![...session.cookies.keys()].some((name) => name.includes("session_token"))
	) {
		await session.auth("sign-in/email", {
			email: owner.email,
			password: owner.password,
		});
	}
	log(`first admin created (${owner.email})`);

	// An sslip.io name resolves to the host's own address, so a browser outside
	// the instance opens the probe the way a person opens a generated domain.
	const demoHost = `probe.${publicHost.replaceAll(".", "-")}.sslip.io`;
	const demo = await createDemoProject(session, { traefikPort, demoHost });
	log("demo project deployed");

	let memberResult = { added: true };
	try {
		await addMember(session, { url, ...member });
		await new Session(url).auth("sign-in/email", {
			email: member.email,
			password: member.password,
		});
		log(`member accepted the invitation (${member.email})`);
	} catch (error) {
		memberResult = { added: false, reason: error.message };
		log(`member not added: ${error.message}`);
	}

	await new Session(url).auth("sign-in/email", {
		email: owner.email,
		password: owner.password,
	});

	mkdirSync(stateDir, { recursive: true });
	writeSecret(join(stateDir, "owner.json"), { ...owner, url });
	if (memberResult.added)
		writeSecret(join(stateDir, "member.json"), { ...member, url });
	return { demo, member: memberResult };
}

// The harness reads one file for every instance, so it is assembled from the
// per-instance records `dokploy.sh` writes as each one finishes booting.
function assemble({ stateDir, project, version, image, bind }) {
	const recordsDir = join(stateDir, "instances");
	const records = readdirSync(recordsDir)
		.filter((file) => file.endsWith(".json"))
		.map((file) => JSON.parse(readFileSync(join(recordsDir, file), "utf8")));
	const pool = { fresh: [], onboarding: [], ready: [] };
	for (const { kind, ...entry } of records) pool[kind]?.push(entry);
	for (const entries of Object.values(pool))
		entries.sort((a, b) =>
			a.name.localeCompare(b.name, "en", { numeric: true }),
		);
	const first = (kind) => pool[kind][0];
	const record = {
		project,
		version,
		image,
		bind,
		ports: Object.fromEntries(
			Object.keys(pool).map((kind) => [kind, first(kind)?.port ?? null]),
		),
		traefikPorts: Object.fromEntries(
			Object.keys(pool).map((kind) => [kind, first(kind)?.traefikPort ?? null]),
		),
		pool,
	};
	writeFileSync(
		join(stateDir, "instance.json"),
		`${JSON.stringify(record, null, "\t")}\n`,
	);
}

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		url: { type: "string" },
		"traefik-port": { type: "string" },
		"state-dir": { type: "string" },
		"public-host": { type: "string" },
		project: { type: "string" },
		version: { type: "string" },
		image: { type: "string" },
		bind: { type: "string" },
	},
});
const [command] = positionals;

try {
	if (command === "assemble") {
		assemble({
			stateDir: values["state-dir"],
			project: values.project,
			version: values.version,
			image: values.image,
			bind: values.bind,
		});
	} else if (!values.url) {
		console.error(
			"usage: seed.mjs probe|ready --url <dokploy url> [--traefik-port N --state-dir DIR]",
		);
		process.exit(2);
	} else if (command === "probe") {
		console.log(await probe(values.url));
	} else if (command === "ready") {
		if (
			!values["traefik-port"] ||
			!values["state-dir"] ||
			!values["public-host"]
		) {
			console.error(
				"ready needs --traefik-port, --state-dir and --public-host",
			);
			process.exit(2);
		}
		const result = await seedReady({
			url: values.url,
			traefikPort: Number(values["traefik-port"]),
			stateDir: values["state-dir"],
			publicHost: values["public-host"],
		});
		console.log(JSON.stringify(result));
	} else {
		console.error(`unknown command: ${command ?? "(none)"}`);
		process.exit(2);
	}
} catch (error) {
	console.error(`seed: error: ${error.message}`);
	process.exit(1);
}
