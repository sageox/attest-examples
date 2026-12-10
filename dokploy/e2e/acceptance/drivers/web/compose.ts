import type { JsonObject, VerbContext, WebGotoAction } from "@sageox/attest";

import {
	ACTIVE_PANEL,
	fill,
	find,
	hostFor,
	locateInside,
	openProject,
	openService,
	openTab,
	pageText,
	press,
	read,
	rememberService,
	replaceEditorText,
	slot,
	target,
	unique,
	waitFor,
	waitForValue,
} from "./ui.js";

// A compose service's page (services/compose/<id>): tabs General, Environment,
// Domains, Deployments, Containers... The compose file is typed into the Raw
// source's editor (compose/general/compose-file-editor.tsx). Its services run
// the same busybox probe as the demo app: each serves its own name at
// /service.txt and its environment at /env.txt.

const DIALOG = '[role="dialog"]';
const CARD = '[data-slot="card"]';
const COMPOSE_FORM = "form#hook-form-save-compose-file";
// The domain card's edit button carries no text; its hover colour is what
// tells it apart in application/domains/show-domains.tsx.
const EDIT_BUTTON = 'button[class*="hover:bg-blue-500/10"]';
const REFRESH_BUTTON = `${ACTIVE_PANEL} button:has(svg.lucide-refresh-cw)`;
// compose-redeploy-hint.tsx: shown on the Domains tab of any compose with a domain.
const REDEPLOY_HINT =
	"Whenever you make changes to domains, remember to redeploy your compose to apply the changes.";
const TRAEFIK_NO_ROUTE = "404 page not found";

// A first start on a loaded host can take a while after the deploy is "done";
// a route or container that never comes still fails well inside a step.
const SETTLE_MS = 90_000;
const REREAD_MS = 2_000;
const SETTLED_READINGS = 2;

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

// The probe command: compose would expand a single "$", so it is doubled.
const PROBE_COMMAND =
	"mkdir -p /www && echo $$SERVICE > /www/service.txt && env | sort > /www/env.txt && exec httpd -f -p 80 -h /www";

function probeService(name: string, extra: string[] = []): string[] {
	return [
		`  ${name}:`,
		"    image: busybox:1.37",
		...extra,
		"    environment:",
		`      SERVICE: ${name}`,
		`    command: ["sh", "-c", "${PROBE_COMMAND}"]`,
	];
}

function composeFile(...services: string[][]): string {
	return ["services:", ...services.flat()].join("\n");
}

function interpolatedService(name: string): string[] {
	return [
		`  ${name}:`,
		"    image: busybox:1.37",
		"    environment:",
		`      SERVICE: ${name}`,
		"      GREETING: ${GREETING}",
		`    command: ["sh", "-c", "${PROBE_COMMAND}"]`,
	];
}

/** The suite's compose files, by the names the features use. */
const SUITE_FILES: Record<string, string> = {
	"two-probes.yml": composeFile(probeService("web"), probeService("worker")),
	"web-and-cache.yml": composeFile(probeService("web"), probeService("cache")),
	// Dokploy writes the compose's variables to a .env beside the file.
	"env-file-probes.yml": composeFile(
		probeService("web", ["    env_file: .env"]),
		probeService("worker", ["    env_file: .env"]),
	),
	"interpolated-probes.yml": composeFile(interpolatedService("web")),
};

export type ComposeType = "docker-compose" | "stack";

function composeType(type: string): ComposeType {
	const normal = type.trim().toLowerCase();
	if (normal === "stack") return "stack";
	if (normal === "docker-compose" || normal === "docker compose")
		return "docker-compose";
	throw new Error(`unknown compose type "${type}"`);
}

/** Creates a compose service in a project's default environment; returns its real name. */
export async function createCompose(
	ctx: VerbContext,
	service: string,
	project: string,
	type: ComposeType,
): Promise<{ created: boolean; name: string }> {
	const name = unique(service);
	await openProject(ctx, project);
	await press(
		ctx,
		target("button", { text: "Create Service" }),
		"Open Create Service",
	);
	await press(
		ctx,
		target('[role="menuitem"]', { text: "Compose" }),
		"Choose Compose",
	);
	await fill(ctx, `${DIALOG} input[name="name"]`, name, "Name the compose");
	if (type === "stack") {
		await press(
			ctx,
			target(`${DIALOG} button[role="combobox"]`, {
				textIncludes: "Docker Compose",
			}),
			"Open the compose type",
		);
		await press(
			ctx,
			target('[role="option"]', { text: "Stack" }),
			"Choose Stack",
		);
	}
	// The App Name follows the name as it is typed; wait for it to catch up
	// before pressing Create.
	await waitForValue(
		ctx,
		`${DIALOG} input[name="appName"]`,
		(value) => value.endsWith(name),
		"Read the App Name",
	);
	await press(
		ctx,
		target(`${DIALOG} button[type="submit"]`, { text: "Create" }),
		"Press Create",
	);
	const listed =
		(await find(
			ctx,
			target('a[href*="/services/compose/"] *', { text: name }),
			"Wait for the new compose in the project",
			30_000,
		)) !== null;
	if (listed) rememberService(ctx, service, name, project);
	return { created: listed, name };
}

/** Saves `yaml` as the compose file of `service` through the Raw source's editor. */
export async function saveComposeFile(
	ctx: VerbContext,
	service: string,
	yaml: string,
): Promise<{ saved: boolean; typedAsWritten: boolean }> {
	await openService(ctx, service);
	await openTab(ctx, "General");
	await press(
		ctx,
		target('[role="tab"]', { text: "Raw" }),
		"Choose the Raw source",
	);
	await waitFor(
		ctx,
		{ selector: `${COMPOSE_FORM} .cm-content` },
		"Wait for the compose editor",
	);
	await replaceEditorText(ctx, COMPOSE_FORM, yaml, "the compose file");
	const typed = await editorText(ctx);
	await press(
		ctx,
		target(`button[form="hook-form-save-compose-file"]`, { text: "Save" }),
		"Save the compose file",
	);
	const saved = await waitFor(
		ctx,
		{ textContains: "Compose config Updated" },
		"Wait for the save to be confirmed",
	);
	return { saved, typedAsWritten: typed === yaml };
}

async function editorText(ctx: VerbContext): Promise<string> {
	const data = await read<{ text: string }>(
		ctx,
		`${COMPOSE_FORM} .cm-content`,
		`(content) => ({ text: [...content.querySelectorAll(".cm-line")].map((line) => line.textContent).join("\\n") })`,
		{
			type: "object",
			properties: { text: { type: "string" } },
			required: ["text"],
			additionalProperties: false,
		},
		"Read the compose file back from the editor",
	);
	return data?.text ?? "";
}

async function openDomainsTab(ctx: VerbContext, service: string) {
	await openService(ctx, service);
	await openTab(ctx, "Domains");
	await find(
		ctx,
		target(`${ACTIVE_PANEL} button`, { text: "Add Domain" }),
		"Wait for the domains to load",
		20_000,
	);
}

/** Enters the compose service a domain routes to by hand (the list is read from the last deploy). */
async function chooseMember(ctx: VerbContext, member: string): Promise<void> {
	await press(
		ctx,
		target(`${DIALOG} button`, { text: "Manual" }),
		"Enter the service name by hand",
	);
	await fill(
		ctx,
		`${DIALOG} input[name="serviceName"]`,
		member,
		`Type the service "${member}"`,
	);
}

/** Adds a domain for one service of a compose; `logicalHost` is a feature's `<name>.demo.test`. */
export async function addComposeDomain(
	ctx: VerbContext,
	service: string,
	logicalHost: string,
	member: string,
	port: string,
): Promise<{ created: boolean; listed: boolean; host: string }> {
	const host = await hostFor(ctx, logicalHost);
	await openDomainsTab(ctx, service);
	await press(
		ctx,
		target(`${ACTIVE_PANEL} button`, { text: "Add Domain" }),
		"Open Add Domain",
	);
	await waitFor(
		ctx,
		{ selector: `${DIALOG} input[name="host"]` },
		"Wait for the domain dialog",
	);
	await chooseMember(ctx, member);
	await fill(ctx, `${DIALOG} input[name="host"]`, host, "Type the host");
	await fill(ctx, `${DIALOG} input[name="port"]`, port, "Type the port");
	await press(
		ctx,
		target(`${DIALOG} button[type="submit"]`, { text: "Create" }),
		"Press Create",
	);
	const created = await waitFor(
		ctx,
		{ textContains: "Domain Created" },
		"Wait for Dokploy to confirm the domain",
	);
	const listed =
		(await find(
			ctx,
			target(`${ACTIVE_PANEL} a`, { text: host }),
			`Find "${host}" in the list`,
			15_000,
		)) !== null;
	return { created, listed, host };
}

interface Reply {
	status: number;
	text: string;
}

/** GET through the instance's Traefik with the host as the browser sends it; null when nothing answered. */
export async function throughTraefik(
	ctx: VerbContext,
	host: string,
	path: string,
	label: string,
): Promise<Reply | null> {
	const { traefik } = await slot(ctx, "ready");
	if (!traefik)
		throw new Error(
			"the ready instance has no Traefik port: run pnpm fixture:up",
		);
	const action: WebGotoAction = {
		executor: "web",
		kind: "goto",
		payload: {
			path: `http://${host}:${new URL(traefik).port}${path}`,
			timeoutMs: 15_000,
			label,
			// Named only so that Attest reports the document's status.
			documentHeaders: ["content-type"],
		},
	};
	try {
		const outcome = await ctx.dispatch(action);
		const status = outcome.raw?.document?.status;
		if (outcome.status !== "completed" || typeof status !== "number")
			return null;
		const page = await pageText(ctx, `${label}: read the reply`);
		return { status, text: page.text };
	} catch {
		return null;
	}
}

/** Re-reads until `accept` holds twice in a row or time runs out; returns the last reply. */
async function settle(
	ctx: VerbContext,
	host: string,
	path: string,
	accept: (reply: Reply) => boolean,
	label: string,
) {
	const started = Date.now();
	let inARow = 0;
	let last: Reply | null = null;
	do {
		last = await throughTraefik(ctx, host, path, label);
		inARow = last && accept(last) ? inARow + 1 : 0;
		if (inARow >= SETTLED_READINGS) break;
		await sleep(REREAD_MS);
	} while (Date.now() - started < SETTLE_MS);
	return {
		settled: inARow >= SETTLED_READINGS,
		waitedMs: Date.now() - started,
		last,
	};
}

/** What a report needs from the last reply: enough to tell Traefik's page from the app's. */
function summary(reading: { last: Reply | null }) {
	return {
		status: reading.last?.status ?? null,
		text: reading.last?.text.slice(0, 80) ?? "",
	};
}

interface ContainerRow extends JsonObject {
	name: string;
	state: string;
}

async function containerTable(
	ctx: VerbContext,
): Promise<{ stack: boolean; rows: ContainerRow[] } | null> {
	return read<{ stack: boolean; rows: ContainerRow[] }>(
		ctx,
		ACTIVE_PANEL,
		`(panel) => ({
			stack: [...panel.querySelectorAll("thead th")].some((th) => (th.textContent || "").trim() === "Node"),
			rows: [...panel.querySelectorAll("tbody tr")].map((tr) => {
				const cells = [...tr.querySelectorAll("td")];
				return { name: (cells[0]?.textContent || "").trim(), state: (cells[1]?.textContent || "").trim().toLowerCase() };
			}),
		})`,
		{
			type: "object",
			properties: {
				stack: { type: "boolean" },
				rows: {
					type: "array",
					items: {
						type: "object",
						properties: {
							name: { type: "string" },
							state: { type: "string" },
						},
						required: ["name", "state"],
						additionalProperties: false,
					},
				},
			},
			required: ["stack", "rows"],
			additionalProperties: false,
		},
		"Read the containers",
	);
}

// Compose names a container <project>-<service>-<n>; a stack task is
// <stack>_<service>.<n>.<task id> (services/docker.ts).
function belongsTo(row: ContainerRow, member: string): boolean {
	return new RegExp(`(^|[-_])${member}([-.])\\d+($|\\.)`).test(row.name);
}

interface Expected {
	value: string;
	/** Every value this scenario wrote that went into it: the variable and those it references. */
	written: string[];
}

/** The variable's expected value: what this scenario wrote, with ${NAME} references resolved. */
function expectedValue(
	ctx: VerbContext,
	service: string,
	name: string,
	fallback: string,
): Expected {
	const stored = ctx.state.get(`variable:${service}:${name}`);
	const raw = typeof stored === "string" ? stored : fallback;
	const written = [raw];
	const value = raw.replace(
		/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,
		(reference, other: string) => {
			const resolved = ctx.state.get(`variable:${service}:${other}`);
			if (typeof resolved !== "string") return reference;
			written.push(resolved);
			return resolved;
		},
	);
	return { value, written };
}

// setVariable appends " <6 random characters>" to every value it writes, so a
// value left by an earlier run cannot pass. Taking those markers back out is
// how what the container saw is compared with what the feature wrote.
function withoutRunMarkers(text: string, written: string[]): string {
	let result = text;
	for (const value of written) {
		const marker = value.match(/ [a-z0-9]{6}$/)?.[0];
		if (marker) result = result.replace(marker, "");
	}
	return result;
}

export const verbs = {
	async add(
		ctx: VerbContext,
		body: { service: string; project: string; type: string },
	) {
		return createCompose(
			ctx,
			body.service,
			body.project,
			composeType(body.type),
		);
	},

	async paste(ctx: VerbContext, body: { service: string; file: string }) {
		const yaml = SUITE_FILES[body.file];
		if (!yaml)
			throw new Error(
				`no suite compose file "${body.file}" (known: ${Object.keys(SUITE_FILES).join(", ")})`,
			);
		return saveComposeFile(ctx, body.service, yaml);
	},

	/** Gives the "web" service a run-unique domain, so checks can read what its container sees. */
	async addReadingDomain(ctx: VerbContext, body: { service: string }) {
		return addComposeDomain(
			ctx,
			body.service,
			`${body.service}-reads.demo.test`,
			"web",
			"80",
		);
	},

	async addDomain(
		ctx: VerbContext,
		body: { service: string; host: string; member: string; port: string },
	) {
		return addComposeDomain(
			ctx,
			body.service,
			body.host,
			body.member,
			body.port,
		);
	},

	async pointDomain(
		ctx: VerbContext,
		body: { service: string; host: string; member: string; port: string },
	) {
		const host = await hostFor(ctx, body.host);
		await openDomainsTab(ctx, body.service);
		await press(
			ctx,
			await locateInside(
				ctx,
				target(`${ACTIVE_PANEL} a`, { text: host }),
				CARD,
				EDIT_BUTTON,
				`edit "${host}"`,
			),
			`Edit "${host}"`,
		);
		// The dialog fills itself from the saved domain; wait so it cannot
		// overwrite what is typed next.
		await waitForValue(
			ctx,
			`${DIALOG} input[name="host"]`,
			(value) => value === host,
			"Wait for the domain to load",
		);
		await chooseMember(ctx, body.member);
		await fill(ctx, `${DIALOG} input[name="port"]`, body.port, "Type the port");
		await press(
			ctx,
			target(`${DIALOG} button[type="submit"]`, { text: "Update" }),
			"Press Update",
		);
		const updated = await waitFor(
			ctx,
			{ textContains: "Domain Updated" },
			"Wait for Dokploy to confirm the change",
		);
		return { updated, host };
	},

	async redeployHint(ctx: VerbContext, body: { service: string }) {
		await openDomainsTab(ctx, body.service);
		const panel = await read<{ text: string }>(
			ctx,
			ACTIVE_PANEL,
			`(panel) => ({ text: (panel.innerText || "").replace(/\\s+/g, " ").trim() })`,
			{
				type: "object",
				properties: { text: { type: "string" } },
				required: ["text"],
				additionalProperties: false,
			},
			"Read the Domains tab",
		);
		return { hinted: (panel?.text ?? "").includes(REDEPLOY_HINT) };
	},

	/**
	 * Reads the Containers tab until the named services are all running
	 * (`want: running`) or none is (`want: stopped`), refreshing as a person
	 * would, and reports what it saw last either way.
	 */
	async services(
		ctx: VerbContext,
		body: { service: string; first: string; second?: string; want: string },
	) {
		const members = [body.first, body.second].filter(
			(member): member is string => typeof member === "string" && member !== "",
		);
		await openService(ctx, body.service);
		await openTab(ctx, "Containers");
		const started = Date.now();
		let table: { stack: boolean; rows: ContainerRow[] } | null = null;
		let allRunning = false;
		let noneRunning = false;
		do {
			const loaded = await waitFor(
				ctx,
				{ gone: `${ACTIVE_PANEL} .animate-spin` },
				"Wait for the containers to load",
				20_000,
			);
			// A tab still loading, or one that could not be read, proves nothing:
			// counted as "none running" it would pass a stopped check for free.
			table = loaded ? await containerTable(ctx) : null;
			const rows = table?.rows ?? [];
			const running = (member: string) =>
				rows.some((row) => belongsTo(row, member) && row.state === "running");
			allRunning = table !== null && members.every(running);
			noneRunning = table !== null && !members.some(running);
			if (body.want === "running" ? allRunning : noneRunning) break;
			await sleep(REREAD_MS);
			await press(ctx, REFRESH_BUTTON, "Refresh the containers");
		} while (Date.now() - started < SETTLE_MS);
		if (!table)
			throw new Error(
				`the Containers tab of "${body.service}" never finished loading, so nothing was read`,
			);
		return {
			allRunning,
			noneRunning,
			stack: table.stack,
			containers: table.rows.map((row) => `${row.name} ${row.state}`),
		};
	},

	async badge(ctx: VerbContext, body: { service: string }) {
		await openService(ctx, body.service);
		await openTab(ctx, "General");
		const data = await read<{ badge: string }>(
			ctx,
			// Read from the page, not ACTIVE_PANEL: the General tab holds the
			// provider tabs, so two panels are active and a read needs one node.
			"html",
			// compose/general/show.tsx: the Deploy Settings title and its type badge share a row.
			`(panel) => {
				const title = [...panel.querySelectorAll("*")].find((el) => el.children.length === 0 && (el.textContent || "").trim() === "Deploy Settings");
				const row = title?.parentElement;
				const badge = row ? [...row.children].find((el) => el !== title) : null;
				return { badge: (badge?.textContent || "").trim() };
			}`,
			{
				type: "object",
				properties: { badge: { type: "string" } },
				required: ["badge"],
				additionalProperties: false,
			},
			"Read the compose type badge",
		);
		return { badge: data?.badge ?? "" };
	},

	async variable(
		ctx: VerbContext,
		body: { service: string; member: string; name: string; value: string },
	) {
		if (body.member !== "web")
			throw new Error(
				`only the "web" service of a suite compose has a domain to read through, not "${body.member}"`,
			);
		const host = await hostFor(ctx, `${body.service}-reads.demo.test`);
		const expected = expectedValue(ctx, body.service, body.name, body.value);
		const pattern = new RegExp(
			`(?:^|\\s)${body.name}=(.*?)(?=\\s[A-Z_][A-Z0-9_]*=|$)`,
		);
		const seen = (reply: Reply) => reply.text.match(pattern)?.[1] ?? null;
		const reading = await settle(
			ctx,
			host,
			"/env.txt",
			(reply) => seen(reply) === expected.value,
			`Open what "${body.member}" of "${body.service}" sees`,
		);
		const observed = reading.last ? seen(reading.last) : null;
		return {
			expected: expected.value,
			seen: observed,
			waitedMs: reading.waitedMs,
			matches:
				reading.settled &&
				observed !== null &&
				withoutRunMarkers(observed, expected.written) === body.value,
		};
	},

	async answers(
		ctx: VerbContext,
		body: { service: string; member: string; host: string },
	) {
		const host = await hostFor(ctx, body.host);
		const reading = await settle(
			ctx,
			host,
			"/service.txt",
			(reply) =>
				reply.status >= 200 && reply.status < 300 && reply.text === body.member,
			`Open "${body.host}"`,
		);
		return {
			host,
			answers: reading.settled,
			waitedMs: reading.waitedMs,
			...summary(reading),
		};
	},

	async silent(
		ctx: VerbContext,
		body: { service: string; member: string; host: string },
	) {
		const host = await hostFor(ctx, body.host);
		// Only Traefik's own "no route" page proves the route is gone: a refused
		// or timed-out request says nothing about the domain.
		const reading = await settle(
			ctx,
			host,
			"/service.txt",
			(reply) => reply.status === 404 && reply.text === TRAEFIK_NO_ROUTE,
			`Open "${body.host}"`,
		);
		return {
			host,
			silent: reading.settled,
			waitedMs: reading.waitedMs,
			...summary(reading),
		};
	},

	async environmentShows(
		ctx: VerbContext,
		body: { service: string; name: string; value: string },
	) {
		await openService(ctx, body.service);
		await openTab(ctx, "Environment");
		await waitFor(
			ctx,
			{ selector: `${ACTIVE_PANEL} .cm-content` },
			"Wait for the variables",
		);
		const data = await read<{ text: string }>(
			ctx,
			`${ACTIVE_PANEL} .cm-content`,
			// Placeholder lines sit inside an empty editor; they are not variables.
			`(content) => {
				const copy = content.cloneNode(true);
				for (const placeholder of copy.querySelectorAll(".cm-placeholder")) placeholder.remove();
				return { text: [...copy.querySelectorAll(".cm-line")].map((line) => line.textContent).join("\\n") };
			}`,
			{
				type: "object",
				properties: { text: { type: "string" } },
				required: ["text"],
				additionalProperties: false,
			},
			"Read the variables",
		);
		const expected = ctx.state.get(`variable:${body.service}:${body.name}`);
		const want = typeof expected === "string" ? expected : body.value;
		const line = (data?.text ?? "")
			.split("\n")
			.find((entry) => entry.startsWith(`${body.name}=`));
		const shown = line?.slice(body.name.length + 1) ?? null;
		return {
			shown,
			matches: shown === want && want.startsWith(body.value),
		};
	},
};

export const verbsMeta = {
	add: { title: "Add a compose service to a project" },
	paste: { title: "Type a compose file into the Raw source and save it" },
	addReadingDomain: { title: "Give the web service a domain to read through" },
	addDomain: { title: "Add a domain for one service of a compose" },
	pointDomain: { title: "Point a compose domain at another service" },
	redeployHint: { title: "Read whether Dokploy asks for a redeploy" },
	services: { title: "Read the compose's containers" },
	badge: { title: "Read the compose type" },
	variable: { title: "Read a variable inside a compose service" },
	answers: { title: "Open a compose service on its domain" },
	silent: { title: "Check a compose domain no longer answers" },
	environmentShows: { title: "Read a variable in the Environment tab" },
};
