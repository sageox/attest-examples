import type {
	JsonObject,
	VerbContext,
	WebClickAction,
	WebFillAction,
	WebGotoAction,
	WebInspectAction,
	WebWaitForAction,
	WebWaitForURLAction,
} from "@sageox/attest";

import type { DokployAction } from "../../../executors/dokploy.js";

// Shared helpers for every Dokploy screen. Dokploy's UI is plain DOM (shadcn
// on Radix), so Attest's native click and fill reach every control; what they
// cannot do is pick a control by the text a person reads ("Deploy", not
// "Reload"). `target` finds the one visible element with that text and hands
// the native click an exact CSS path to it. Finding is a read; the click is
// still real browser input, so a disabled or covered control refuses it.

export interface Target extends JsonObject {
	css: string;
	/** Keep only elements whose visible text, trimmed, equals this. */
	text: string | null;
	/** Keep only elements whose visible text contains this. */
	textIncludes: string | null;
	/** Search only inside the first visible element matching this CSS. */
	within: string | null;
}

interface TargetOptions {
	text?: string;
	textIncludes?: string;
	within?: string;
}

export function target(css: string, options: TargetOptions = {}): Target {
	return {
		css,
		text: options.text ?? null,
		textIncludes: options.textIncludes ?? null,
		within: options.within ?? null,
	};
}

export type Slot = "fresh" | "onboarding" | "ready";

const DEFAULT_TIMEOUT_MS = 15_000;
const POLL_MS = 250;

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Page-side: an exact nth-child path to the one visible element `t` describes, or why there is none. */
function locator(t: Target): string {
	return `(root) => {
		const t = ${JSON.stringify(t)};
		const visible = (el) => {
			const box = el.getBoundingClientRect();
			const style = getComputedStyle(el);
			return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && style.display !== "none";
		};
		const text = (el) => (el.innerText || "").replace(/\\s+/g, " ").trim();
		const scope = t.within ? [...root.querySelectorAll(t.within)].find(visible) : root;
		if (!scope) return { path: null, seen: 0, matched: 0 };
		const all = [...scope.querySelectorAll(t.css)];
		const candidates = all.filter((el) => visible(el)
			&& (t.text === null || text(el) === t.text)
			&& (t.textIncludes === null || text(el).includes(t.textIncludes)));
		// A wrapper often has exactly the same text as the element inside it;
		// the innermost one is what a person points at.
		const matched = candidates.filter((el) => !candidates.some((other) => other !== el && el.contains(other)));
		if (matched.length !== 1) return { path: null, seen: all.length, matched: matched.length };
		const parts = [];
		for (let el = matched[0]; el && el.parentElement; el = el.parentElement) {
			parts.unshift(el.localName + ":nth-child(" + ([...el.parentElement.children].indexOf(el) + 1) + ")");
		}
		return { path: "html > " + parts.join(" > "), seen: all.length, matched: 1 };
	}`;
}

const LOCATED_SCHEMA = {
	type: "object",
	properties: {
		path: { anyOf: [{ type: "string" }, { type: "null" }] },
		seen: { type: "number" },
		matched: { type: "number" },
	},
	required: ["path", "seen", "matched"],
	additionalProperties: false,
};

function describe(t: Target): string {
	const text =
		t.text !== null
			? ` "${t.text}"`
			: t.textIncludes !== null
				? ` containing "${t.textIncludes}"`
				: "";
	return `${t.css}${text}${t.within ? ` in ${t.within}` : ""}`;
}

/** Waits until exactly one visible element matches `t` and returns its exact CSS path. */
export async function locate(
	ctx: VerbContext,
	t: Target,
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
	const deadline = Date.now() + timeoutMs;
	let last = { path: null as string | null, seen: 0, matched: 0 };
	do {
		const action: WebInspectAction = {
			executor: "web",
			kind: "inspect",
			payload: {
				selector: "html",
				project: locator(t),
				schema: LOCATED_SCHEMA,
				timeoutMs: null,
				label,
			},
		};
		const outcome = await ctx.dispatch(action);
		const data = outcome.raw.data as typeof last | null;
		if (data) last = data;
		if (last.path) return last.path;
		await sleep(POLL_MS);
	} while (Date.now() < deadline);
	throw new Error(
		`${label}: no single visible ${describe(t)} within ${timeoutMs} ms (css matches ${last.seen}, text matches ${last.matched})`,
	);
}

export async function goto(
	ctx: VerbContext,
	url: string,
	label: string,
): Promise<void> {
	const action: WebGotoAction = {
		executor: "web",
		kind: "goto",
		payload: { path: url, timeoutMs: null, label },
	};
	const outcome = await ctx.dispatch(action);
	if (outcome.status !== "completed")
		throw new Error(
			`${label}: navigation to ${new URL(url).pathname} did not complete`,
		);
}

/**
 * Opens a page of the Dokploy app and waits until React has bound `ready`.
 * If the page has not become interactive it is loaded once more; the retry is
 * returned so a step can report it rather than hide it.
 */
export async function openApp(
	ctx: VerbContext,
	url: string,
	ready: string,
	label: string,
): Promise<{ reloaded: boolean }> {
	await goto(ctx, url, label);
	if (
		await waitFor(
			ctx,
			{ hydrated: ready },
			`${label}: wait for the page to come alive`,
			20_000,
		)
	)
		return { reloaded: false };
	await goto(ctx, url, `${label} again (the first load never came alive)`);
	if (await waitFor(ctx, { hydrated: ready }, `${label}: wait again`, 30_000))
		return { reloaded: true };
	throw new Error(
		`${label}: the page loaded twice but never came alive; see the network log`,
	);
}

export async function waitFor(
	ctx: VerbContext,
	condition: {
		selector?: string;
		textContains?: string;
		hydrated?: string;
		gone?: string;
	},
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<boolean> {
	const action: WebWaitForAction = {
		executor: "web",
		kind: "waitFor",
		payload: {
			selector: condition.selector ?? null,
			textContains: condition.textContains ?? null,
			hydrated: condition.hydrated ?? null,
			gone: condition.gone ?? null,
			timeoutMs,
			label,
		},
	};
	const outcome = await ctx.dispatch(action);
	return outcome.status === "completed";
}

/** Waits for the page's path to match `pattern`; returns the path it settled on, or null. */
export async function waitForPath(
	ctx: VerbContext,
	origin: string,
	pattern: string,
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<boolean> {
	const action: WebWaitForURLAction = {
		executor: "web",
		kind: "waitForURL",
		payload: {
			url: null,
			pattern: {
				source: `^${origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${pattern}`,
				flags: "",
			},
			timeoutMs,
			label,
		},
	};
	const outcome = await ctx.dispatch(action);
	return outcome.raw.satisfied === true;
}

export async function press(
	ctx: VerbContext,
	t: Target | string,
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<void> {
	const selector =
		typeof t === "string"
			? t
			: await locate(ctx, t, `Find: ${label}`, timeoutMs);
	const action: WebClickAction = {
		executor: "web",
		kind: "click",
		payload: { selector, timeoutMs: null, label },
	};
	const outcome = await ctx.dispatch(action);
	if (outcome.status !== "completed" || !outcome.raw.clicked)
		throw new Error(`${label}: the click was not taken`);
}

export async function fill(
	ctx: VerbContext,
	selector: string,
	value: string,
	label: string,
): Promise<void> {
	const action: WebFillAction = {
		executor: "web",
		kind: "fill",
		payload: { selector, value, timeoutMs: null, label },
	};
	const outcome = await ctx.dispatch(action);
	if (outcome.status !== "completed" || !outcome.raw.filled)
		throw new Error(`${label}: the field did not take the value`);
}

export async function read<T extends JsonObject>(
	ctx: VerbContext,
	selector: string,
	project: string,
	schema: JsonObject,
	label: string,
): Promise<T | null> {
	const action: WebInspectAction = {
		executor: "web",
		kind: "inspect",
		payload: { selector, project, schema, timeoutMs: null, label },
	};
	const outcome = await ctx.dispatch(action);
	return (outcome.raw.data as T | null) ?? null;
}

/** The visible text of the whole page, whitespace collapsed. */
export async function pageText(
	ctx: VerbContext,
	label: string,
): Promise<{ path: string; text: string }> {
	const data = await read<{ path: string; text: string }>(
		ctx,
		"html",
		`(root) => ({ path: location.pathname, text: (root.querySelector("body").innerText || "").replace(/\\s+/g, " ").trim() })`,
		{
			type: "object",
			properties: { path: { type: "string" }, text: { type: "string" } },
			required: ["path", "text"],
			additionalProperties: false,
		},
		label,
	);
	return data ?? { path: "", text: "" };
}

async function dokploy<R extends JsonObject>(
	ctx: VerbContext,
	kind: DokployAction["kind"],
	payload: JsonObject,
): Promise<R> {
	const action: DokployAction = { executor: "dokploy", kind, payload };
	const outcome = await ctx.dispatch(action);
	if (outcome.status !== "completed") throw new Error(`dokploy ${kind} failed`);
	return outcome.raw as R;
}

export function slot(ctx: VerbContext, name: Slot) {
	return dokploy<{
		url: string;
		traefik: string | null;
		probeHost: string | null;
	}>(ctx, "slot", { slot: name });
}

export function account(ctx: VerbContext, who: "owner" | "member") {
	return dokploy<{ email: string }>(ctx, "account", { account: who });
}

/** Types an account's password into the focused field without the value entering driver code. */
export function typePassword(ctx: VerbContext, who: "owner" | "member") {
	const name =
		who === "owner" ? "DOKPLOY_OWNER_PASSWORD" : "DOKPLOY_MEMBER_PASSWORD";
	return dokploy(ctx, "typeSecret", { name });
}

/** Replaces the contents of a code editor (CodeMirror) with `text`, as typed input. */
export async function replaceEditorText(
	ctx: VerbContext,
	editor: string,
	text: string,
	label: string,
): Promise<void> {
	await press(ctx, `${editor} .cm-content`, `Click into ${label}`);
	await dokploy(ctx, "selectAll", {});
	await dokploy(ctx, "insertText", { text });
}

/** A run-unique suffix, so concurrent scenarios on one instance never touch each other's things. */
export function unique(base: string): string {
	return `${base}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Like `locate`, but answers null instead of throwing when nothing matches in time. */
export async function find(
	ctx: VerbContext,
	t: Target,
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string | null> {
	try {
		return await locate(ctx, t, label, timeoutMs);
	} catch {
		return null;
	}
}

/**
 * An exact CSS path to the one visible `control` inside the nearest `container`
 * around the element `anchor` describes, such as the delete button on the card
 * that shows one domain. Throws when the anchor or the control is missing.
 */
export async function locateInside(
	ctx: VerbContext,
	anchor: Target,
	container: string,
	control: string,
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
	const deadline = Date.now() + timeoutMs;
	let last = "nothing read yet";
	do {
		const anchorPath = await find(ctx, anchor, `Find: ${label}`, 2_000);
		if (anchorPath) {
			const found = await read<{ path: string | null; why: string }>(
				ctx,
				anchorPath,
				`(anchor) => {
					const visible = (el) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height > 0; };
					const box = anchor.closest(${JSON.stringify(container)});
					if (!box) return { path: null, why: "nothing around it matches " + ${JSON.stringify(container)} };
					const matches = [...box.querySelectorAll(${JSON.stringify(control)})].filter(visible);
					if (matches.length !== 1) return { path: null, why: matches.length + " visible matches for " + ${JSON.stringify(control)} };
					const parts = [];
					for (let el = matches[0]; el && el.parentElement; el = el.parentElement) {
						parts.unshift(el.localName + ":nth-child(" + ([...el.parentElement.children].indexOf(el) + 1) + ")");
					}
					return { path: "html > " + parts.join(" > "), why: "" };
				}`,
				{
					type: "object",
					properties: {
						path: { anyOf: [{ type: "string" }, { type: "null" }] },
						why: { type: "string" },
					},
					required: ["path", "why"],
					additionalProperties: false,
				},
				`Find: ${label}`,
			);
			if (found?.path) return found.path;
			last = found?.why ?? "unreadable";
		} else last = `no single visible ${describe(anchor)}`;
		await sleep(POLL_MS);
	} while (Date.now() < deadline);
	throw new Error(`${label}: ${last} within ${timeoutMs} ms`);
}

/** The current value of a form field, or null when it is not on the page. */
export async function fieldValue(
	ctx: VerbContext,
	selector: string,
	label: string,
): Promise<string | null> {
	const data = await read<{ value: string | null }>(
		ctx,
		"html",
		`(root) => ({ value: root.querySelector(${JSON.stringify(selector)})?.value ?? null })`,
		{
			type: "object",
			properties: { value: { anyOf: [{ type: "string" }, { type: "null" }] } },
			required: ["value"],
			additionalProperties: false,
		},
		label,
	);
	return data?.value ?? null;
}

/** Waits until a form field holds a value that `accept` takes; returns the last value read. */
export async function waitForValue(
	ctx: VerbContext,
	selector: string,
	accept: (value: string) => boolean,
	label: string,
	timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string | null> {
	const deadline = Date.now() + timeoutMs;
	let value: string | null = null;
	do {
		value = await fieldValue(ctx, selector, label);
		if (value !== null && accept(value)) return value;
		await sleep(POLL_MS);
	} while (Date.now() < deadline);
	return value;
}

// Ready instances keep what earlier runs created, so a scenario that creates a
// service gives it a run-unique name. Features name it plainly ("whoami"); this
// map is the one place every verb turns that name into the real one. Services
// the fixture seeded ("probe", "demo-db") are not in it and keep their names.
export function serviceName(ctx: VerbContext, service: string): string {
	const real = ctx.state.get(`service:${service}`);
	return typeof real === "string" ? real : service;
}

export function rememberService(
	ctx: VerbContext,
	service: string,
	real: string,
	project: string,
): void {
	ctx.state.set(`service:${service}`, real);
	ctx.state.set(`project:${service}`, project);
}

function projectOf(ctx: VerbContext, service: string): string {
	const project = ctx.state.get(`project:${service}`);
	return typeof project === "string" ? project : "Demo";
}

const DEMO_DOMAIN = ".demo.test";

/**
 * The real host behind a feature's `<name>.demo.test`. The probe's seeded
 * domain is `probe.demo.test`; any other name becomes a run-unique sslip.io
 * name on the same address, so the browser resolves it to this instance's
 * Traefik exactly as Dokploy's own generated domains resolve.
 */
export async function hostFor(
	ctx: VerbContext,
	logical: string,
): Promise<string> {
	const known = ctx.state.get(`host:${logical}`);
	if (typeof known === "string") return known;
	const { probeHost } = await slot(ctx, "ready");
	if (!probeHost)
		throw new Error(
			"the ready instance has no probe domain: run pnpm fixture:up",
		);
	if (logical === `probe${DEMO_DOMAIN}`) return probeHost;
	if (!logical.endsWith(DEMO_DOMAIN))
		throw new Error(
			`"${logical}" is not a <name>${DEMO_DOMAIN} host, and nothing else resolves to this instance`,
		);
	const name = logical.slice(0, -DEMO_DOMAIN.length).replaceAll(".", "-");
	const address = probeHost.slice(probeHost.indexOf(".") + 1);
	const real = `${unique(name)}.${address}`;
	ctx.state.set(`host:${logical}`, real);
	return real;
}

export type ServiceKind =
	| "application"
	| "compose"
	| "postgres"
	| "mysql"
	| "mariadb"
	| "mongo"
	| "redis"
	| "libsql";

/** The Projects page, then the project's card, the way a person gets there. */
export async function openProject(
	ctx: VerbContext,
	project: string,
): Promise<string> {
	const { url } = await slot(ctx, "ready");
	await openApp(
		ctx,
		`${url}/dashboard/projects`,
		'a[href*="/environment/"]',
		"Open Projects",
	);
	await press(
		ctx,
		target('a[href*="/environment/"] span', { text: project }),
		`Open the project "${project}"`,
		30_000,
	);
	await waitForPath(
		ctx,
		url,
		"/dashboard/project/[^/]+/environment/[^/?]+$",
		"Wait for the project",
		20_000,
	);
	return url;
}

/** Opens any service's page (application, compose or database) from its project. */
export async function openService(
	ctx: VerbContext,
	service: string,
): Promise<{ url: string; kind: ServiceKind }> {
	const name = serviceName(ctx, service);
	const url = await openProject(ctx, projectOf(ctx, service));
	await press(
		ctx,
		target('a[href*="/services/"] *', { text: name }),
		`Open the service "${name}"`,
		30_000,
	);
	await waitForPath(
		ctx,
		url,
		"/dashboard/project/.+/services/[^/]+/",
		"Wait for the service page",
		20_000,
	);
	const here = await read<{ path: string }>(
		ctx,
		"html",
		"() => ({ path: location.pathname })",
		{
			type: "object",
			properties: { path: { type: "string" } },
			required: ["path"],
			additionalProperties: false,
		},
		"Read which kind of service this is",
	);
	const kind = here?.path.match(/\/services\/([^/]+)\//)?.[1];
	if (!kind) throw new Error(`"${name}" opened no service page`);
	return { url, kind: kind as ServiceKind };
}

export const ACTIVE_PANEL = '[role="tabpanel"][data-state="active"]';

export async function openTab(ctx: VerbContext, tab: string): Promise<void> {
	await press(
		ctx,
		target('[role="tab"]', { text: tab }),
		`Open the ${tab} tab`,
	);
	await waitFor(ctx, { selector: ACTIVE_PANEL }, `Wait for the ${tab} tab`);
}

/** Dokploy asks before every Deploy, Stop, Start and Delete; this answers yes. */
export async function confirm(ctx: VerbContext, label: string): Promise<void> {
	await press(
		ctx,
		target('[role="alertdialog"] button', { text: "Confirm" }),
		label,
	);
}

export const verbs = {
	async reload(ctx: VerbContext) {
		const here = await read<{ href: string }>(
			ctx,
			"html",
			"() => ({ href: location.href })",
			{
				type: "object",
				properties: { href: { type: "string" } },
				required: ["href"],
				additionalProperties: false,
			},
			"Read the current address",
		);
		if (!here) throw new Error("Reload: could not read the current address");
		await goto(ctx, here.href, "Reload the page");
		return { reloaded: true };
	},
};

export const verbsMeta = {
	reload: { title: "Reload the page" },
};
