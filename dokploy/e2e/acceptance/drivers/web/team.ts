import { createHash, randomBytes } from "node:crypto";

import type { JsonObject, JsonValue, VerbContext } from "@sageox/attest";

import {
	account,
	fill,
	goto,
	locate,
	openApp,
	openProject,
	pageText,
	press,
	read,
	rememberService,
	slot,
	target,
	waitFor,
	waitForPath,
} from "./ui.js";

// Working as a team: Users (permissions, invitations), Profile (API keys), and
// what a member is refused. A permission is proven on the server, not by a
// hidden button: Casey's own browser sends the request a client would send
// (`fetch('/api/trpc/<procedure>')` with Casey's session), and Jordan sending
// the same request is the proof the request itself is valid. Neither the
// answer's data nor any credential leaves the page: only its status, its tRPC
// error code and the names it lists come back.

type Ids = { run: string; scenario: string };

// The services `fixture/seed.mjs` creates keep their names on every instance.
const FIXTURE_SERVICES = new Set(["probe", "demo-db"]);
// Every project Dokploy creates starts with this environment.
const DEFAULT_ENVIRONMENT = "production";

/**
 * Ready instances keep what earlier runs created, so whatever a scenario
 * creates gets a suffix unique to the run and the scenario. It is derived, not
 * random, so every persona's browser in one scenario arrives at the same name:
 * Casey creates "casey-app-1a2b3c" and Jordan looks for exactly that one.
 */
export function scenarioUnique(value: string, ids: Ids): string {
	const suffix = createHash("sha256")
		.update(`${ids.run}/${ids.scenario}`)
		.digest("hex")
		.slice(0, 6);
	const at = value.indexOf("@");
	if (at > 0) return `${value.slice(0, at)}-${suffix}${value.slice(at)}`;
	const dot = value.indexOf(".");
	if (dot > 0) return `${value.slice(0, dot)}-${suffix}${value.slice(dot)}`;
	return `${value}-${suffix}`;
}

function serviceFor(service: string, ids: Ids): string {
	return FIXTURE_SERVICES.has(service) ? service : scenarioUnique(service, ids);
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function objectSchema(properties: Record<string, JsonObject>): JsonObject {
	return {
		type: "object",
		properties,
		required: Object.keys(properties),
		additionalProperties: false,
	};
}

const STRING = { type: "string" };
const NUMBER = { type: "number" };
const BOOLEAN = { type: "boolean" };
const NULLABLE_STRING = { anyOf: [{ type: "string" }, { type: "null" }] };
const STRINGS = { type: "array", items: { type: "string" } };

// Page-side: an exact nth-child CSS path to `el`, for Attest's native click.
const PATH_OF = `(el) => {
	const parts = [];
	for (let e = el; e && e.parentElement; e = e.parentElement) {
		parts.unshift(e.localName + ":nth-child(" + ([...e.parentElement.children].indexOf(e) + 1) + ")");
	}
	return "html > " + parts.join(" > ");
}`;

const TEXT_OF = `(el) => (el.innerText || "").replace(/\\s+/g, " ").trim()`;

type Located = { path: string | null; state: string | null; why: string };

const LOCATED_SCHEMA = objectSchema({
	path: NULLABLE_STRING,
	state: NULLABLE_STRING,
	why: STRING,
});

/** Polls a page-side finder until it names one control; returns its path and data-state. */
async function control(
	ctx: VerbContext,
	finder: string,
	label: string,
	timeoutMs = 15_000,
): Promise<{ path: string; state: string | null }> {
	const deadline = Date.now() + timeoutMs;
	let why = "nothing read yet";
	do {
		const found = await read<Located>(
			ctx,
			"html",
			finder,
			LOCATED_SCHEMA,
			`Find: ${label}`,
		);
		if (found?.path) return { path: found.path, state: found.state };
		why = found?.why ?? "unreadable";
		await sleep(250);
	} while (Date.now() < deadline);
	throw new Error(`${label}: ${why} within ${timeoutMs} ms`);
}

/** The form control a visible label names (shadcn's FormLabel points at it with `for`), inside `within`. */
function labelledFinder(within: string, label: string): string {
	return `(root) => {
		const text = ${TEXT_OF};
		const pathOf = ${PATH_OF};
		const visible = (el) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height > 0; };
		const scope = [...root.querySelectorAll(${JSON.stringify(within)})].find(visible);
		if (!scope) return { path: null, state: null, why: "no visible " + ${JSON.stringify(within)} };
		const controls = [...scope.querySelectorAll("label")]
			.filter((l) => text(l) === ${JSON.stringify(label)} && l.htmlFor)
			.map((l) => document.getElementById(l.htmlFor))
			.filter((el) => el && visible(el));
		if (controls.length !== 1) return { path: null, state: null, why: controls.length + " controls labelled " + ${JSON.stringify(label)} };
		return { path: pathOf(controls[0]), state: controls[0].getAttribute("data-state"), why: "" };
	}`;
}

/** Picks `option` in the Radix select a label names. */
async function choose(
	ctx: VerbContext,
	within: string,
	label: string,
	option: string,
): Promise<void> {
	const trigger = await control(
		ctx,
		labelledFinder(within, label),
		`the ${label} select`,
	);
	await press(ctx, trigger.path, `Open ${label}`);
	await press(
		ctx,
		target('[role="option"]', { text: option }),
		`Choose "${option}" for ${label}`,
	);
}

// ---------------------------------------------------------------------------
// Asking the server directly

export type ServerAnswer = {
	procedure: string;
	/** HTTP status; 0 when no answer came back at all. */
	status: number;
	/** tRPC's error code, e.g. UNAUTHORIZED. */
	code: string | null;
	message: string | null;
	/** The server ran the procedure and answered with a result. */
	answered: boolean;
	/** The result carried data (a void mutation answers without any). */
	shown: boolean;
	/** The `name` of the result, or of each item when it is a list. */
	names: string[];
	id: string | null;
	name: string | null;
	host: string | null;
};

type ServerRequest = {
	procedure: string;
	input: JsonValue;
	kind: "query" | "mutation";
	/** Authenticate with the API key copied under this name instead of the browser's session. */
	apiKey: string | null;
};

const ANSWER = "team:server-answer";
const KEY_STASH = "dokploy-e2e:api-key:";
const COPY_STASH = "dokploy-e2e:copied";

const ANSWER_SCHEMA = objectSchema({
	procedure: STRING,
	status: NUMBER,
	code: NULLABLE_STRING,
	message: NULLABLE_STRING,
	answered: BOOLEAN,
	shown: BOOLEAN,
	names: STRINGS,
	id: NULLABLE_STRING,
	name: NULLABLE_STRING,
	host: NULLABLE_STRING,
});

/** Makes sure the page is on this Dokploy, so a request carries its session. */
async function onDokploy(ctx: VerbContext): Promise<string> {
	const { url } = await slot(ctx, "ready");
	const here = await read<{ origin: string }>(
		ctx,
		"html",
		"() => ({ origin: location.origin })",
		objectSchema({ origin: STRING }),
		"Read which site the page is on",
	);
	if (here?.origin !== new URL(url).origin)
		await goto(ctx, `${url}/dashboard/projects`, "Open Dokploy");
	return url;
}

/** Sends one tRPC request from the page, as Dokploy's own client would; returns a summary of the answer. */
async function askServer(
	ctx: VerbContext,
	request: ServerRequest,
	label: string,
): Promise<ServerAnswer> {
	await onDokploy(ctx);
	const answer = await read<ServerAnswer>(
		ctx,
		"html",
		`async () => {
			const r = ${JSON.stringify(request)};
			const empty = { procedure: r.procedure, status: 0, code: null, message: null, answered: false, shown: false, names: [], id: null, name: null, host: null };
			const headers = {};
			let credentials = "same-origin";
			if (r.apiKey !== null) {
				const key = sessionStorage.getItem(${JSON.stringify(KEY_STASH)} + r.apiKey);
				if (!key) return { ...empty, code: "NO_COPIED_KEY", message: "no key named " + r.apiKey + " was copied in this browser" };
				headers["x-api-key"] = key;
				// Only the key may vouch for the request, never the browser's own sign-in.
				credentials = "omit";
			}
			const base = "/api/trpc/" + r.procedure;
			let response;
			try {
				response = r.kind === "query"
					? await fetch(r.input === null ? base : base + "?input=" + encodeURIComponent(JSON.stringify({ json: r.input })), { headers, credentials })
					: await fetch(base, { method: "POST", headers: { ...headers, "content-type": "application/json" }, credentials, body: JSON.stringify({ json: r.input }) });
			} catch (error) {
				return { ...empty, code: "NO_ANSWER", message: String(error).slice(0, 200) };
			}
			const payload = await response.json().catch(() => null);
			const error = payload && payload.error ? payload.error.json : null;
			const answered = response.ok && !!(payload && payload.result);
			const data = answered ? payload.result.data && payload.result.data.json : null;
			const str = (v) => (typeof v === "string" ? v : null);
			const items = Array.isArray(data) ? data : data ? [data] : [];
			const one = data && !Array.isArray(data) && typeof data === "object" ? data : {};
			return {
				procedure: r.procedure,
				status: response.status,
				code: str(error && error.data && error.data.code),
				message: str(error && error.message) === null ? null : error.message.slice(0, 200),
				answered,
				shown: data !== null && data !== undefined,
				names: items.map((item) => str(item && item.name)).filter((n) => n !== null).slice(0, 200),
				id: str(one.id),
				name: str(one.name),
				host: str(one.host),
			};
		}`,
		ANSWER_SCHEMA,
		label,
	);
	if (!answer) throw new Error(`${label}: the page returned nothing`);
	return answer;
}

/** Keeps the answer to the request a scenario is about, for its Then steps. */
function remember(ctx: VerbContext, answer: ServerAnswer): void {
	ctx.state.set(ANSWER, answer);
}

function lastAnswer(ctx: VerbContext): ServerAnswer {
	const answer = ctx.state.get(ANSWER);
	if (!answer || typeof answer !== "object")
		throw new Error(
			"nobody asked Dokploy's server anything in this browser yet",
		);
	return answer as ServerAnswer;
}

/** A refusal is the server saying "not you": 401 or 403, and no result. A 400 or 500 is not one. */
function refusal(answer: ServerAnswer) {
	return {
		refused:
			(answer.status === 401 || answer.status === 403) && !answer.answered,
		status: answer.status,
		code: answer.code,
		message: answer.message,
	};
}

async function activeOrganization(
	ctx: VerbContext,
): Promise<{ id: string; name: string }> {
	const answer = await askServer(
		ctx,
		{
			procedure: "organization.active",
			input: null,
			kind: "query",
			apiKey: null,
		},
		"Read the active organization",
	);
	if (!answer.id || !answer.name)
		throw new Error(
			`no active organization in this browser (HTTP ${answer.status})`,
		);
	return { id: answer.id, name: answer.name };
}

// ---------------------------------------------------------------------------
// Screens

type Screen = { path: string; marker: string };

// The text each screen shows once it has loaded (its card description), so
// "kept out" never passes on a page that simply has not rendered yet.
const SCREENS: Record<string, Screen> = {
	Profile: { path: "/dashboard/settings/profile", marker: "API/CLI Keys" },
	Users: {
		path: "/dashboard/settings/users",
		marker: "Add your users to your Dokploy account.",
	},
	"Web Server": {
		path: "/dashboard/settings/server",
		marker: "Reload or clean the web server.",
	},
	"Remote Servers": {
		path: "/dashboard/settings/servers",
		marker: "Add servers to deploy your applications remotely.",
	},
	"S3 Destinations": {
		path: "/dashboard/settings/destinations",
		marker: "Add your providers like AWS S3",
	},
	Notifications: {
		path: "/dashboard/settings/notifications",
		marker: "Add your providers to receive notifications",
	},
	Certificates: {
		path: "/dashboard/settings/certificates",
		marker: "Create certificates in the Traefik directory",
	},
};

function screenNamed(name: string): Screen {
	const screen = SCREENS[name];
	if (!screen) throw new Error(`no screen called "${name}" is known here`);
	return screen;
}

/** Waits until the page either shows the screen or has been sent elsewhere. */
async function settleOn(
	ctx: VerbContext,
	screen: Screen,
	label: string,
): Promise<{ path: string; text: string; shown: boolean }> {
	const deadline = Date.now() + 20_000;
	let page = { path: "", text: "" };
	do {
		page = await pageText(ctx, label);
		const shown =
			page.path === screen.path && page.text.includes(screen.marker);
		if (shown || (page.path !== "" && page.path !== screen.path))
			return { ...page, shown };
		await sleep(500);
	} while (Date.now() < deadline);
	return { ...page, shown: false };
}

/** Opens a settings screen by its address, the way someone who knows the URL would. */
async function openScreen(
	ctx: VerbContext,
	name: string,
): Promise<{ path: string; text: string; shown: boolean }> {
	const screen = screenNamed(name);
	const { url } = await slot(ctx, "ready");
	await goto(ctx, `${url}${screen.path}`, `Open ${name}`);
	return settleOn(ctx, screen, `Read ${name}`);
}

// ---------------------------------------------------------------------------
// Projects and services

const SERVICE_LINK = 'a[href*="/services/"]';

/** Opens the project and reads which of `names` have a service card there. */
async function servicesShown(
	ctx: VerbContext,
	project: string,
	names: string[],
): Promise<{ present: boolean[]; cards: number }> {
	await openProject(ctx, project);
	const deadline = Date.now() + 30_000;
	let seen = { present: names.map(() => false), cards: 0, loaded: false };
	do {
		const data = await read<typeof seen>(
			ctx,
			"html",
			`(root) => {
				const text = ${TEXT_OF};
				const links = [...root.querySelectorAll(${JSON.stringify(SERVICE_LINK)})];
				const names = ${JSON.stringify(names)};
				return {
					present: names.map((name) => links.some((a) => [...a.querySelectorAll("*")].some((el) => text(el) === name))),
					cards: links.length,
					// environment page: the grid, or its empty state once the query answered
					loaded: links.length > 0 || text(root.querySelector("body")).includes("No services added yet"),
				};
			}`,
			objectSchema({
				present: { type: "array", items: BOOLEAN },
				cards: NUMBER,
				loaded: BOOLEAN,
			}),
			`Read the services in "${project}"`,
		);
		if (data) seen = data;
		if (seen.loaded) break;
		await sleep(500);
	} while (Date.now() < deadline);
	if (!seen.loaded)
		throw new Error(`the services of "${project}" never finished loading`);
	return { present: seen.present, cards: seen.cards };
}

/** The type and id behind a service card, read from its link (/services/<type>/<id>). */
async function serviceLink(
	ctx: VerbContext,
	project: string,
	service: string,
): Promise<{ type: string; id: string }> {
	await openProject(ctx, project);
	const path = await locate(
		ctx,
		target(`${SERVICE_LINK} *`, { text: service }),
		`Find the service "${service}"`,
		30_000,
	);
	const link = await read<{ href: string }>(
		ctx,
		path,
		`(el) => ({ href: el.closest("a").getAttribute("href") })`,
		objectSchema({ href: STRING }),
		`Read where "${service}" links to`,
	);
	const match = link?.href.match(/\/services\/([^/]+)\/([^/?#]+)/);
	if (!match) throw new Error(`"${service}" links to no service page`);
	return { type: match[1], id: match[2] };
}

/** The environment id of the project's page, as its address shows it. */
async function environmentOf(
	ctx: VerbContext,
	project: string,
): Promise<string> {
	await openProject(ctx, project);
	const page = await pageText(ctx, "Read the project's address");
	const match = page.path.match(/\/environment\/([^/?#]+)/);
	if (!match) throw new Error(`"${project}" opened no environment`);
	return match[1];
}

// ---------------------------------------------------------------------------
// Users page

const USERS_HEAD = "2FA";
const INVITATIONS_HEAD = "Expires At";

type Table = { head: string; rows: string[][] };

/** Opens Users and reads both tables, once both have loaded. */
async function readUsersPage(
	ctx: VerbContext,
): Promise<{ users: Table | null; invitations: Table | null }> {
	const screen = await openScreen(ctx, "Users");
	if (!screen.shown)
		throw new Error(`Users did not open (landed on ${screen.path})`);
	const deadline = Date.now() + 20_000;
	let tables: Table[] = [];
	do {
		const data = await read<{ tables: Table[]; loading: boolean }>(
			ctx,
			"html",
			`(root) => {
				const text = ${TEXT_OF};
				return {
					tables: [...root.querySelectorAll("table")].map((table) => ({
						head: text(table.querySelector("thead") || table),
						rows: [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.cells].map(text)),
					})),
					// show-users.tsx and show-invitations.tsx both say this until their query answers
					loading: text(root.querySelector("body")).includes("Loading..."),
				};
			}`,
			objectSchema({
				tables: {
					type: "array",
					items: objectSchema({
						head: STRING,
						rows: { type: "array", items: STRINGS },
					}),
				},
				loading: BOOLEAN,
			}),
			"Read Users",
		);
		tables = data?.tables ?? [];
		const users = tables.find((t) => t.head.includes(USERS_HEAD));
		// the owner's own row, marked "(You)", proves the users query answered
		if (!data?.loading && users?.rows.some((row) => row[0]?.endsWith("(You)")))
			break;
		await sleep(500);
	} while (Date.now() < deadline);
	return {
		users: tables.find((t) => t.head.includes(USERS_HEAD)) ?? null,
		invitations: tables.find((t) => t.head.includes(INVITATIONS_HEAD)) ?? null,
	};
}

function rowsFor(table: Table | null, email: string): string[][] {
	return (table?.rows ?? []).filter(
		(row) => row[0] === email || row[0]?.startsWith(`${email} `),
	);
}

/** Opens the "..." menu on the row for `email` in the table whose header holds `head`. */
async function openRowMenu(
	ctx: VerbContext,
	head: string,
	email: string,
	label: string,
): Promise<void> {
	const button = await control(
		ctx,
		`(root) => {
			const text = ${TEXT_OF};
			const pathOf = ${PATH_OF};
			const table = [...root.querySelectorAll("table")].find((t) => text(t.querySelector("thead") || t).includes(${JSON.stringify(head)}));
			if (!table) return { path: null, state: null, why: "no table headed " + ${JSON.stringify(head)} };
			const rows = [...table.querySelectorAll("tbody tr")].filter((tr) => tr.cells[0] && text(tr.cells[0]).split(" ")[0] === ${JSON.stringify(email)});
			if (rows.length !== 1) return { path: null, state: null, why: rows.length + " rows for " + ${JSON.stringify(email)} };
			const menu = rows[0].querySelector('button[aria-haspopup="menu"]');
			if (!menu) return { path: null, state: null, why: "that row offers no actions" };
			return { path: pathOf(menu), state: null, why: "" };
		}`,
		label,
		20_000,
	);
	await press(ctx, button.path, label);
}

// ---------------------------------------------------------------------------
// Permissions dialog (users/add-permissions.tsx)

const PERMISSIONS = '[role="dialog"]:has(#hook-form-add-permissions)';

type PermissionTarget =
	| { kind: "switch"; label: string }
	| { kind: "project"; project: string; item: string | null };

function permissionFinder(want: PermissionTarget): string {
	return `(root) => {
		const want = ${JSON.stringify(want)};
		const text = ${TEXT_OF};
		const pathOf = ${PATH_OF};
		const dialog = root.querySelector(${JSON.stringify(PERMISSIONS)});
		if (!dialog) return { path: null, state: null, why: "the permissions dialog is not open" };
		const controlOf = (label) => (label.htmlFor ? document.getElementById(label.htmlFor) : null);
		let label = null;
		if (want.kind === "switch") {
			const found = [...dialog.querySelectorAll("label")].filter((l) => text(l) === want.label && controlOf(l) && controlOf(l).getAttribute("role") === "switch");
			if (found.length !== 1) return { path: null, state: null, why: found.length + " switches labelled " + want.label };
			label = found[0];
		} else {
			// A project's name is the one bold label of its item; its environments
			// and services are labelled inside that same item.
			const projects = [...dialog.querySelectorAll("label.font-semibold")].filter((l) => text(l) === want.project);
			if (projects.length !== 1) return { path: null, state: null, why: projects.length + " projects named " + want.project };
			if (want.item === null) label = projects[0];
			else {
				const item = projects[0].parentElement && projects[0].parentElement.parentElement;
				const found = item ? [...item.querySelectorAll("label")].filter((l) => l !== projects[0] && text(l) === want.item) : [];
				if (found.length !== 1) return { path: null, state: null, why: found.length + " entries named " + want.item + " in " + want.project };
				label = found[0];
			}
		}
		const box = controlOf(label);
		if (!box) return { path: null, state: null, why: "the label points at no control" };
		return { path: pathOf(box), state: box.getAttribute("data-state"), why: "" };
	}`;
}

function describeTarget(want: PermissionTarget): string {
	if (want.kind === "switch") return `"${want.label}"`;
	return want.item === null
		? `the project "${want.project}"`
		: `"${want.item}" in "${want.project}"`;
}

/** Users, Casey's row, Add Permissions; returns once Casey's saved permissions fill the form. */
async function openPermissions(
	ctx: VerbContext,
	watch: PermissionTarget[],
): Promise<void> {
	const { email } = await account(ctx, "member");
	const screen = await openScreen(ctx, "Users");
	if (!screen.shown)
		throw new Error(`Users did not open (landed on ${screen.path})`);
	await openRowMenu(ctx, USERS_HEAD, email, "Open Casey's actions");
	await press(
		ctx,
		target('[role="menuitem"]', { text: "Add Permissions" }),
		"Choose Add Permissions",
	);
	await waitFor(
		ctx,
		{ selector: PERMISSIONS },
		"Wait for the permissions dialog",
	);
	// The form opens with every toggle off and is reset to Casey's saved
	// permissions when that query answers; a click before the reset would be
	// undone by it. Two identical reads in a row mean the reset has happened.
	let previous = "";
	const deadline = Date.now() + 15_000;
	while (Date.now() < deadline) {
		const states: string[] = [];
		for (const want of watch) {
			const found = await control(
				ctx,
				permissionFinder(want),
				describeTarget(want),
			);
			states.push(found.state ?? "");
		}
		const now = states.join(",");
		if (now === previous) return;
		previous = now;
		await sleep(750);
	}
}

async function setPermission(
	ctx: VerbContext,
	want: PermissionTarget,
	on: boolean,
): Promise<void> {
	const label = describeTarget(want);
	const found = await control(ctx, permissionFinder(want), label);
	if ((found.state === "checked") === on) return;
	await press(ctx, found.path, `${on ? "Turn on" : "Turn off"} ${label}`);
	const deadline = Date.now() + 3_000;
	do {
		const after = await control(ctx, permissionFinder(want), label);
		if ((after.state === "checked") === on) return;
		await sleep(250);
	} while (Date.now() < deadline);
	throw new Error(`${label} did not turn ${on ? "on" : "off"}`);
}

async function savePermissions(ctx: VerbContext): Promise<boolean> {
	await press(
		ctx,
		target(`${PERMISSIONS} button[type="submit"]`, { text: "Update" }),
		"Press Update",
	);
	// The dialog closes only once the server saved them; an error stays inside it.
	return waitFor(
		ctx,
		{ gone: PERMISSIONS },
		"Wait for the permissions to be saved",
		20_000,
	);
}

// ---------------------------------------------------------------------------
// Settings a member must not change (team/member-permissions admin-screens)

type AdminChange = {
	/** What the Examples row says, e.g. add a server named "edge-1". */
	pattern: RegExp;
	request: (value: string) => { procedure: string; input: JsonValue };
	/** The query an owner reads the screen's contents from. */
	list: string;
};

const NO_EVENTS = {
	appBuildError: false,
	databaseBackup: false,
	dokployBackup: false,
	volumeBackup: false,
	dokployRestart: false,
	appDeploy: false,
	dockerCleanup: false,
	serverThreshold: false,
};

// Each request is the one the screen's own form sends (routers/<name>.ts), with
// synthetic values that reach nothing: a TEST-NET address, a .test endpoint.
const ADMIN_CHANGES: Record<string, AdminChange> = {
	"Web Server": {
		pattern: /^serve Dokploy on the domain "([^"]+)"$/,
		request: (host) => ({
			procedure: "settings.assignDomainServer",
			input: {
				host,
				certificateType: "none",
				https: false,
				letsEncryptEmail: "",
			},
		}),
		list: "settings.getWebServerSettings",
	},
	"Remote Servers": {
		pattern: /^add a server named "([^"]+)"$/,
		request: (name) => ({
			procedure: "server.create",
			input: {
				name,
				description: "",
				ipAddress: "192.0.2.10",
				port: 22,
				username: "root",
				// nothing connects to it
				sshKeyId: null,
				serverType: "deploy",
				enableDockerCleanup: false,
			},
		}),
		list: "server.all",
	},
	"S3 Destinations": {
		pattern: /^add a destination named "([^"]+)"$/,
		request: (name) => ({
			procedure: "destination.create",
			input: {
				name,
				provider: "AWS",
				accessKey: "e2e-access-key",
				secretAccessKey: "e2e-placeholder",
				bucket: "offsite-backups",
				region: "us-east-1",
				endpoint: "https://s3.example.test",
				additionalFlags: [],
			},
		}),
		list: "destination.all",
	},
	Notifications: {
		pattern: /^add a notification named "([^"]+)"$/,
		request: (name) => ({
			procedure: "notification.createSlack",
			input: {
				name,
				webhookUrl: "https://hooks.example.test/deploy-alerts",
				channel: "#deploys",
				...NO_EVENTS,
			},
		}),
		list: "notification.all",
	},
	Certificates: {
		pattern: /^add a certificate named "([^"]+)"$/,
		request: (name) => ({
			procedure: "certificates.create",
			// Placeholders: nothing in the scenario serves this certificate.
			input: {
				name,
				certificateData: "e2e placeholder certificate",
				privateKey: "e2e placeholder key",
				autoRenew: false,
				organizationId: "",
			},
		}),
		list: "certificates.all",
	},
};

function adminChange(
	screen: string,
	change: string,
	ids: Ids,
): { change: AdminChange; value: string } {
	const known = ADMIN_CHANGES[screen];
	if (!known) throw new Error(`no request is known for "${screen}"`);
	const match = change.match(known.pattern);
	if (!match)
		throw new Error(
			`"${change}" is not the change "${screen}" makes (${known.pattern})`,
		);
	return { change: known, value: scenarioUnique(match[1], ids) };
}

// ---------------------------------------------------------------------------
// API keys (settings/api/*)

type KeyRecord = {
	real: string;
	expiry: string;
	shownInDialog: boolean;
	copied: boolean;
};

function keyRecord(ctx: VerbContext, key: string): KeyRecord {
	const record = ctx.state.get(`team:api-key:${key}`);
	if (!record || typeof record !== "object")
		throw new Error(`no API key named "${key}" was generated in this browser`);
	return record as KeyRecord;
}

/**
 * Arms a one-off listener that keeps what the next copy puts on the clipboard,
 * in this tab only. Dokploy copies with copy-to-clipboard, which selects the
 * text and stops the event at its own element, so the capture phase on the
 * document is the place that still sees the selection.
 */
async function armCopy(ctx: VerbContext, stash: string): Promise<void> {
	await read<{ armed: boolean }>(
		ctx,
		"html",
		`() => {
			sessionStorage.removeItem(${JSON.stringify(stash)});
			document.addEventListener("copy", () => sessionStorage.setItem(${JSON.stringify(stash)}, String(getSelection())), { capture: true, once: true });
			return { armed: true };
		}`,
		objectSchema({ armed: BOOLEAN }),
		"Get ready to keep what is copied",
	);
}

/** The API/CLI Keys card for `name` on Profile: whether it is listed and shows an expiry. */
async function keyCard(
	ctx: VerbContext,
	name: string,
): Promise<{ listed: boolean; expiryShown: boolean; button: string | null }> {
	const deadline = Date.now() + 20_000;
	let card = {
		listed: false,
		expiryShown: false,
		button: null as string | null,
		loaded: false,
	};
	do {
		const data = await read<typeof card>(
			ctx,
			"html",
			`(root) => {
				const text = ${TEXT_OF};
				const pathOf = ${PATH_OF};
				const body = text(root.querySelector("body"));
				// show-api-keys.tsx: one bordered card per key, its name in a span
				const names = [...root.querySelectorAll("span.font-medium")].filter((s) => text(s) === ${JSON.stringify(name)});
				const box = names.length === 1 ? names[0].closest(".rounded-lg.border") : null;
				const button = box ? box.querySelector("button") : null;
				return {
					listed: names.length === 1,
					expiryShown: !!box && text(box).includes("Expires in"),
					button: button ? pathOf(button) : null,
					// The card waits on the permissions query; the keys it lists come
					// from user.get, which the page prefetches, so they are current by then.
					loaded: body.includes("API/CLI Keys"),
				};
			}`,
			objectSchema({
				listed: BOOLEAN,
				expiryShown: BOOLEAN,
				button: NULLABLE_STRING,
				loaded: BOOLEAN,
			}),
			`Read the API key "${name}"`,
		);
		if (data) card = data;
		if (card.loaded) break;
		await sleep(500);
	} while (Date.now() < deadline);
	if (!card.loaded) throw new Error("the API/CLI Keys never finished loading");
	return {
		listed: card.listed,
		expiryShown: card.expiryShown,
		button: card.button,
	};
}

// ---------------------------------------------------------------------------

export const verbs = {
	async open(ctx: VerbContext, body: { screen: string }) {
		if (!SCREENS[body.screen]) {
			// Anything that is not a settings screen is a project, opened from Projects.
			await openProject(ctx, body.screen);
			const page = await pageText(ctx, `Read "${body.screen}"`);
			return { screen: body.screen, path: page.path, settled: true };
		}
		const page = await openScreen(ctx, body.screen);
		return {
			screen: body.screen,
			path: page.path,
			settled: page.path !== "",
		};
	},

	async keptOut(ctx: VerbContext, body: { screen: string }) {
		const screen = screenNamed(body.screen);
		const page = await pageText(ctx, `Read where "${body.screen}" went`);
		return {
			path: page.path,
			keptOut: page.path !== screen.path && !page.text.includes(screen.marker),
		};
	},

	async grantServices(
		ctx: VerbContext,
		body: { project: string; service: string; withheld: string },
	) {
		// Casey has no screen that shows the withheld service's id; Jordan does.
		const withheld = await serviceLink(ctx, body.project, body.withheld);
		const granted: PermissionTarget = {
			kind: "project",
			project: body.project,
			item: body.service,
		};
		const kept: PermissionTarget = {
			kind: "project",
			project: body.project,
			item: body.withheld,
		};
		await openPermissions(ctx, [granted, kept]);
		// Ticking a service ticks its environment and project too.
		await setPermission(ctx, granted, true);
		await setPermission(ctx, kept, false);
		const saved = await savePermissions(ctx);
		return { saved, withheldType: withheld.type, withheldId: withheld.id };
	},

	async grantProject(
		ctx: VerbContext,
		body: { project: string; without: string },
	) {
		const environment: PermissionTarget = {
			kind: "project",
			project: body.project,
			item: DEFAULT_ENVIRONMENT,
		};
		const switchOff: PermissionTarget = { kind: "switch", label: body.without };
		await openPermissions(ctx, [environment, switchOff]);
		// Ticking the environment ticks the project; Casey can open its page.
		await setPermission(ctx, environment, true);
		await setPermission(ctx, switchOff, false);
		return { saved: await savePermissions(ctx) };
	},

	async turnOn(ctx: VerbContext, body: { permission: string }) {
		const toggle: PermissionTarget = { kind: "switch", label: body.permission };
		await openPermissions(ctx, [toggle]);
		await setPermission(ctx, toggle, true);
		return { saved: await savePermissions(ctx) };
	},

	async askForSettings(
		ctx: VerbContext,
		body: { service: string; type: string; id: string },
	) {
		const answer = await askServer(
			ctx,
			{
				procedure: `${body.type}.one`,
				input: { [`${body.type}Id`]: body.id },
				kind: "query",
				apiKey: null,
			},
			`Ask the server for the settings of "${body.service}"`,
		);
		remember(ctx, answer);
		return { asked: true, status: answer.status };
	},

	async askToAddApplication(
		ctx: VerbContext,
		body: { service: string; project: string } & Ids,
	) {
		const name = serviceFor(body.service, body);
		const environmentId = await environmentOf(ctx, body.project);
		const answer = await askServer(
			ctx,
			{
				procedure: "application.create",
				input: { name, environmentId },
				kind: "mutation",
				apiKey: null,
			},
			`Ask the server to add the application "${name}"`,
		);
		remember(ctx, answer);
		return { asked: true, name, status: answer.status };
	},

	async askAdminChange(
		ctx: VerbContext,
		body: { screen: string; change: string } & Ids,
	) {
		const { change, value } = adminChange(body.screen, body.change, body);
		const answer = await askServer(
			ctx,
			{ ...change.request(value), kind: "mutation", apiKey: null },
			`Ask the server to change "${body.screen}"`,
		);
		remember(ctx, answer);
		return { asked: true, value, status: answer.status };
	},

	async addApplication(
		ctx: VerbContext,
		body: { service: string; project: string } & Ids,
	) {
		const name = serviceFor(body.service, body);
		await openProject(ctx, body.project);
		await press(
			ctx,
			target("button", { text: "Create Service" }),
			"Open Create Service",
		);
		await press(
			ctx,
			target('[role="menuitem"]', { text: "Application" }),
			"Choose Application",
		);
		await fill(
			ctx,
			'[role="dialog"] input[name="name"]',
			name,
			"Name the application",
		);
		await press(
			ctx,
			target('[role="dialog"] button[type="submit"]', { text: "Create" }),
			"Press Create",
		);
		let listed = true;
		try {
			await locate(
				ctx,
				target('a[href*="/services/application/"] *', { text: name }),
				"Wait for the new application in the project",
				30_000,
			);
		} catch {
			listed = false;
		}
		if (listed) rememberService(ctx, body.service, name, body.project);
		return { created: listed, name };
	},

	async refused(ctx: VerbContext) {
		return refusal(lastAnswer(ctx));
	},

	async refusedSettings(ctx: VerbContext) {
		const answer = lastAnswer(ctx);
		return { ...refusal(answer), shownNothing: !answer.shown };
	},

	async shownSettings(ctx: VerbContext, body: { service: string }) {
		const answer = lastAnswer(ctx);
		return {
			answered: answer.answered,
			status: answer.status,
			isThatService: answer.name === body.service,
		};
	},

	async projectServices(
		ctx: VerbContext,
		body: { project: string; shown: string[]; hidden: string[] } & Ids,
	) {
		const shown = body.shown.map((s) => serviceFor(s, body));
		const hidden = body.hidden.map((s) => serviceFor(s, body));
		// A service created a moment ago can take a refresh to appear.
		let seen = await servicesShown(ctx, body.project, [...shown, ...hidden]);
		for (let attempt = 0; attempt < 2; attempt++) {
			if (seen.present.slice(0, shown.length).every(Boolean)) break;
			await sleep(2_000);
			seen = await servicesShown(ctx, body.project, [...shown, ...hidden]);
		}
		return {
			allShown: seen.present.slice(0, shown.length).every(Boolean),
			noneHidden: !seen.present.slice(shown.length).some(Boolean),
			cards: seen.cards,
		};
	},

	async addServiceOffered(ctx: VerbContext) {
		await locate(
			ctx,
			target("button", { text: "Project Environment" }),
			"Wait for the project's page",
			30_000,
		);
		// The button waits on a separate permissions query; anyone allowed to add
		// services sees it within moments, so absence is read only after that.
		const deadline = Date.now() + 5_000;
		let offered = false;
		do {
			const page = await read<{ offered: boolean }>(
				ctx,
				"html",
				`(root) => ({ offered: [...root.querySelectorAll("button")].some((b) => (b.innerText || "").trim() === "Create Service") })`,
				objectSchema({ offered: BOOLEAN }),
				"Look for Create Service",
			);
			offered = page?.offered ?? false;
			if (offered) break;
			await sleep(500);
		} while (Date.now() < deadline);
		return { offered };
	},

	async adminChangeShown(
		ctx: VerbContext,
		body: { screen: string; change: string } & Ids,
	) {
		const { change, value } = adminChange(body.screen, body.change, body);
		// What the server holds tells when the screen has caught up with it.
		const list = await askServer(
			ctx,
			{ procedure: change.list, input: null, kind: "query", apiKey: null },
			`Read what "${body.screen}" holds`,
		);
		if (!list.answered)
			throw new Error(
				`the owner could not read "${body.screen}" (HTTP ${list.status})`,
			);
		const onServer =
			body.screen === "Web Server"
				? list.host === value
				: list.names.includes(value);
		const page = await openScreen(ctx, body.screen);
		if (!page.shown)
			throw new Error(`"${body.screen}" did not open (landed on ${page.path})`);
		const deadline = Date.now() + 15_000;
		let onScreen = false;
		do {
			if (body.screen === "Web Server") {
				const field = await read<{ value: string | null }>(
					ctx,
					"html",
					`(root) => ({ value: root.querySelector('input[name="domain"]') ? root.querySelector('input[name="domain"]').value : null })`,
					objectSchema({ value: NULLABLE_STRING }),
					"Read the server domain",
				);
				onScreen = field?.value === value;
				// the form is filled from the same query; once it shows what the server holds, it has loaded
				if (field?.value === (list.host ?? "")) break;
			} else {
				const text = (await pageText(ctx, `Read "${body.screen}"`)).text;
				onScreen = text.includes(value);
				const loaded =
					list.names.length === 0 ||
					list.names.some((name) => text.includes(name));
				if (loaded && onScreen === onServer) break;
			}
			await sleep(500);
		} while (Date.now() < deadline);
		return { onServer, onScreen, value };
	},

	async invite(ctx: VerbContext, body: { email: string } & Ids) {
		const email = scenarioUnique(body.email, body);
		const dialog = '[role="dialog"]:has(#hook-form-add-invitation)';
		const screen = await openScreen(ctx, "Users");
		if (!screen.shown)
			throw new Error(`Users did not open (landed on ${screen.path})`);
		const organization = await activeOrganization(ctx);
		await press(
			ctx,
			target("button", { text: "Add Invitation" }),
			"Press Add Invitation",
		);
		await waitFor(ctx, { selector: dialog }, "Wait for the invitation form");
		// Invitation Link and Member are the defaults; checked, never assumed.
		for (const [label, option] of [
			["Invite Method", "Invitation Link"],
			["Role", "Member"],
		] as const) {
			const select = await control(
				ctx,
				labelledFinder(dialog, label),
				`the ${label} select`,
			);
			const shows = await read<{ text: string }>(
				ctx,
				select.path,
				`(el) => ({ text: (el.innerText || "").trim() })`,
				objectSchema({ text: STRING }),
				`Read ${label}`,
			);
			if (shows?.text !== option) await choose(ctx, dialog, label, option);
		}
		await fill(ctx, `${dialog} input[name="email"]`, email, "Type the email");
		await press(
			ctx,
			target(`${dialog} button[type="submit"]`, { text: "Create" }),
			"Press Create",
		);
		const created = await waitFor(
			ctx,
			{ gone: dialog },
			"Wait for the invitation to be created",
			20_000,
		);
		ctx.state.set("team:invited", email);
		return { invited: created, email, organizationId: organization.id };
	},

	async copyInvitation(ctx: VerbContext) {
		const email = ctx.state.get("team:invited");
		if (typeof email !== "string")
			throw new Error("nobody was invited in this browser");
		const page = await pageText(ctx, "Read where the page is");
		if (page.path !== SCREENS.Users.path) await openScreen(ctx, "Users");
		await openRowMenu(
			ctx,
			INVITATIONS_HEAD,
			email,
			"Open the invitation's actions",
		);
		await armCopy(ctx, COPY_STASH);
		await press(
			ctx,
			target('[role="menuitem"]', { text: "Copy Invitation" }),
			"Press Copy Invitation",
		);
		const copied = await read<{ link: string | null }>(
			ctx,
			"html",
			`() => ({ link: sessionStorage.getItem(${JSON.stringify(COPY_STASH)}) })`,
			objectSchema({ link: NULLABLE_STRING }),
			"Read what was copied",
		);
		const link = copied?.link ?? "";
		// The link lets anyone create an account, so it travels as a secret.
		if (link) ctx.exportPrivate("invitationLink", link);
		return { copied: /\/invitation\?token=./.test(link) };
	},

	async invitationPending(ctx: VerbContext, body: { email: string } & Ids) {
		const email = scenarioUnique(body.email, body);
		const { invitations } = await readUsersPage(ctx);
		const statuses = rowsFor(invitations, email).map((row) => row[2] ?? "");
		return { pending: statuses.includes("pending"), statuses };
	},

	async acceptInvitation(
		ctx: VerbContext,
		body: { link: string; fullName: string; email: string },
	) {
		const form = 'form:has(input[name="confirmPassword"])';
		const space = body.fullName.indexOf(" ");
		const first = space > 0 ? body.fullName.slice(0, space) : body.fullName;
		const last = space > 0 ? body.fullName.slice(space + 1) : body.fullName;
		const password = randomBytes(18).toString("base64url");
		// Registered before it is typed, so every output from here on masks it.
		ctx.exportPrivate("teammatePassword", password);
		const opened = await openApp(
			ctx,
			body.link,
			`${form} button[type="submit"]`,
			"Open the invitation link",
		);
		// The email is filled in from the invitation, once mounted, and cannot be edited.
		const deadline = Date.now() + 10_000;
		let shown: { email: string | null } | null = null;
		do {
			shown = await read<{ email: string | null }>(
				ctx,
				"html",
				`(root) => ({ email: root.querySelector(${JSON.stringify(`${form} input[name="email"]`)}) ? root.querySelector(${JSON.stringify(`${form} input[name="email"]`)}).value : null })`,
				objectSchema({ email: NULLABLE_STRING }),
				"Read the invited email",
			);
			if (shown?.email) break;
			await sleep(500);
		} while (Date.now() < deadline);
		// Read back, and type again once if the form did not keep the values.
		for (let attempt = 0; attempt < 2; attempt++) {
			await fill(
				ctx,
				`${form} input[name="name"]`,
				first,
				"Type the first name",
			);
			await fill(
				ctx,
				`${form} input[name="lastName"]`,
				last,
				"Type the last name",
			);
			await fill(
				ctx,
				`${form} input[name="password"]`,
				password,
				"Type a password",
			);
			await fill(
				ctx,
				`${form} input[name="confirmPassword"]`,
				password,
				"Confirm the password",
			);
			const kept = await read<{ kept: boolean }>(
				ctx,
				"html",
				`(root) => {
					const value = (name) => (root.querySelector(${JSON.stringify(form)} + ' input[name="' + name + '"]') || {}).value || "";
					return { kept: value("name") === ${JSON.stringify(first)} && value("lastName") === ${JSON.stringify(last)} && value("password").length > 0 && value("password") === value("confirmPassword") };
				}`,
				objectSchema({ kept: BOOLEAN }),
				"Check the form kept what was typed",
			);
			if (kept?.kept) break;
			await sleep(1_000);
		}
		await press(
			ctx,
			target(`${form} button[type="submit"]`, { text: "Register" }),
			"Press Register",
		);
		const { url } = await slot(ctx, "ready");
		const registered = await waitForPath(
			ctx,
			url,
			"/dashboard/home",
			"Wait for Home",
			45_000,
		);
		return {
			registered,
			invitedEmailShown: shown?.email === body.email,
			reloaded: opened.reloaded,
		};
	},

	async landedInOrganization(
		ctx: VerbContext,
		body: { organizationId: string },
	) {
		const page = await pageText(ctx, "Read where the new teammate landed");
		const organization = await activeOrganization(ctx);
		// The organization switcher at the top of the sidebar names it once its query answers.
		const deadline = Date.now() + 10_000;
		let nameShown = false;
		do {
			nameShown = (
				await pageText(ctx, "Read the organization switcher")
			).text.includes(organization.name);
			if (nameShown) break;
			await sleep(500);
		} while (Date.now() < deadline);
		return {
			onHome: page.path === "/dashboard/home",
			inThatOrganization: organization.id === body.organizationId,
			nameShown,
		};
	},

	async memberListed(ctx: VerbContext, body: { email: string } & Ids) {
		const email = scenarioUnique(body.email, body);
		const { users, invitations } = await readUsersPage(ctx);
		const roles = rowsFor(users, email).map((row) => row[1] ?? "");
		const statuses = rowsFor(invitations, email).map((row) => row[2] ?? "");
		return {
			member: roles.length === 1 && roles[0] === "member",
			pendingLeft: statuses.includes("pending"),
			roles,
			statuses,
		};
	},

	async generateApiKey(
		ctx: VerbContext,
		body: { key: string; expiry: string } & Ids,
	) {
		const real = scenarioUnique(body.key, body);
		const form = '[role="dialog"]:has(input[name="prefix"])';
		const organization = await activeOrganization(ctx);
		const page = await pageText(ctx, "Read where the page is");
		if (page.path !== SCREENS.Profile.path) await openScreen(ctx, "Profile");
		await press(
			ctx,
			target("button", { text: "Generate New Key" }),
			"Press Generate New Key",
		);
		await waitFor(ctx, { selector: form }, "Wait for the key form");
		await fill(ctx, `${form} input[name="name"]`, real, "Name the key");
		await choose(ctx, form, "Expiration", body.expiry);
		await choose(ctx, form, "Organization", organization.name);
		await press(
			ctx,
			target(`${form} button[type="submit"]`, { text: "Generate" }),
			"Press Generate",
		);
		await waitFor(
			ctx,
			{ textContains: "API Key Generated Successfully" },
			"Wait for the new key",
			20_000,
		);
		// The key is read and compared in the page; it never comes back here.
		const shown = await read<{ shown: boolean }>(
			ctx,
			"html",
			`(root) => {
				const dialog = [...root.querySelectorAll('[role="dialog"]')].find((d) => (d.innerText || "").includes("API Key Generated Successfully"));
				const key = dialog && dialog.querySelector(".cm-content") ? dialog.querySelector(".cm-content").innerText.trim() : "";
				return { shown: key.length > 0 && dialog.innerText.includes("You won't be able to see it again") };
			}`,
			objectSchema({ shown: BOOLEAN }),
			"Read the new key's dialog",
		);
		const stash = `${KEY_STASH}${body.key}`;
		await armCopy(ctx, stash);
		await press(
			ctx,
			target('[role="dialog"] button', { text: "Copy to Clipboard" }),
			"Press Copy to Clipboard",
		);
		const copied = await read<{ copied: boolean }>(
			ctx,
			"html",
			`(root) => {
				const kept = sessionStorage.getItem(${JSON.stringify(stash)}) || "";
				const content = root.querySelector('[role="dialog"] .cm-content');
				return { copied: kept.length > 0 && !!content && content.innerText.trim() === kept };
			}`,
			objectSchema({ copied: BOOLEAN }),
			"Check the copied key is the one shown",
		);
		// The dialog's corner X is also labelled "Close" (for screen readers).
		await press(
			ctx,
			target('[role="dialog"] div.justify-end > button', { text: "Close" }),
			"Press Close",
		);
		await waitFor(
			ctx,
			{ gone: '[role="dialog"]' },
			"Wait for the dialog to close",
		);
		const record: KeyRecord = {
			real,
			expiry: body.expiry,
			shownInDialog: shown?.shown ?? false,
			copied: copied?.copied ?? false,
		};
		ctx.state.set(`team:api-key:${body.key}`, record);
		ctx.state.set("team:last-api-key", body.key);
		return { generated: true, copied: record.copied };
	},

	async keyShownOnce(ctx: VerbContext) {
		const key = ctx.state.get("team:last-api-key");
		if (typeof key !== "string")
			throw new Error("no API key was generated in this browser");
		const record = keyRecord(ctx, key);
		const after = await read<{ stillShown: boolean }>(
			ctx,
			"html",
			`(root) => {
				const kept = sessionStorage.getItem(${JSON.stringify(`${KEY_STASH}${key}`)}) || "";
				return { stillShown: kept.length > 0 && (root.querySelector("body").innerText || "").includes(kept) };
			}`,
			objectSchema({ stillShown: BOOLEAN }),
			"Look for the key on the page after closing it",
		);
		return {
			shownInDialog: record.shownInDialog,
			copied: record.copied,
			hiddenAfterwards: after ? !after.stillShown : false,
		};
	},

	async keyListed(ctx: VerbContext, body: { key: string; reload: boolean }) {
		const record = keyRecord(ctx, body.key);
		if (body.reload) await openScreen(ctx, "Profile");
		const card = await keyCard(ctx, record.real);
		return {
			listed: card.listed,
			expiryAsChosen: card.expiryShown === (record.expiry !== "Never"),
		};
	},

	async deleteApiKey(ctx: VerbContext, body: { key: string }) {
		const record = keyRecord(ctx, body.key);
		const page = await openScreen(ctx, "Profile");
		if (!page.shown)
			throw new Error(`Profile did not open (landed on ${page.path})`);
		const card = await keyCard(ctx, record.real);
		if (!card.button)
			throw new Error(`no API key named "${record.real}" to delete`);
		await press(ctx, card.button, `Press delete on "${record.real}"`);
		await press(
			ctx,
			target('[role="alertdialog"] button', { text: "Confirm" }),
			"Confirm the delete",
		);
		const deadline = Date.now() + 15_000;
		let listed = true;
		do {
			listed = (await keyCard(ctx, record.real)).listed;
			if (!listed) break;
			await sleep(500);
		} while (Date.now() < deadline);
		return { deleted: !listed };
	},

	async askWithKey(ctx: VerbContext, body: { key: string }) {
		keyRecord(ctx, body.key);
		const answer = await askServer(
			ctx,
			{
				procedure: "project.all",
				input: null,
				kind: "query",
				apiKey: body.key,
			},
			`Ask for the projects with the "${body.key}" key`,
		);
		remember(ctx, answer);
		return { asked: true, status: answer.status };
	},

	async answerIncludesProject(ctx: VerbContext, body: { project: string }) {
		const answer = lastAnswer(ctx);
		return {
			answered: answer.answered,
			status: answer.status,
			includes: answer.names.includes(body.project),
		};
	},
};

export const verbsMeta = {
	open: { title: "Open a screen or a project" },
	keptOut: { title: "Check the screen stayed closed" },
	grantServices: { title: "Give Casey some services of a project" },
	grantProject: { title: "Give Casey a project, without one permission" },
	turnOn: { title: "Turn on a permission for Casey" },
	askForSettings: { title: "Ask the server for a service's settings" },
	askToAddApplication: { title: "Ask the server to add an application" },
	askAdminChange: { title: "Ask the server to change a settings screen" },
	addApplication: { title: "Add an application from the project page" },
	refused: { title: "Check the server refused" },
	refusedSettings: { title: "Check the server refused and showed nothing" },
	shownSettings: { title: "Check the server answered with the settings" },
	projectServices: { title: "Read the services in a project" },
	addServiceOffered: { title: "Look for a way to add a service" },
	adminChangeShown: { title: "Read a settings screen for the change" },
	invite: { title: "Invite a teammate" },
	copyInvitation: { title: "Copy the invitation link" },
	invitationPending: { title: "Read the invitation's status" },
	acceptInvitation: { title: "Create an account from an invitation" },
	landedInOrganization: { title: "Check where the new teammate landed" },
	memberListed: { title: "Read the teammate on Users" },
	generateApiKey: { title: "Generate an API key" },
	keyShownOnce: { title: "Check the key was shown once" },
	keyListed: { title: "Read an API key on Profile" },
	deleteApiKey: { title: "Delete an API key" },
	askWithKey: { title: "Ask the server with an API key" },
	answerIncludesProject: { title: "Read the projects in the answer" },
};
