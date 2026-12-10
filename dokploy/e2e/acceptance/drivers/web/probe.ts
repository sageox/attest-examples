import type { VerbContext, WebGotoAction } from "@sageox/attest";

import { goto, hostFor, pageText, serviceName, slot } from "./ui.js";

// The demo project's "probe" app writes its own environment to /env.txt when
// it starts and serves it on its domain, through the instance's Traefik.
// Reading it is reading what the running process actually got, which is the
// check that matters.

// A rolling update takes a few seconds to replace the old container. A
// person refreshes; this re-reads for a bounded time and reports how long the
// new value took, so a slow or missing rollout still fails and stays visible.
const ROLLOUT_WAIT_MS = 60_000;
const REREAD_MS = 2_000;
// Long enough for a first start on a loaded host (image already pulled by the
// deployment); a route that never answers still fails well inside a step.
const ANSWER_WAIT_MS = 90_000;
// Two readings in a row, so a container that answers once on its way down, or
// a route that flaps while Traefik reloads its files, is not taken as settled.
const SETTLED_READINGS = 2;

// What Traefik itself sends when it answers instead of an app: no router for
// the host, or a router whose service has nothing running behind it.
const TRAEFIK_NO_ROUTE = "404 page not found";
const TRAEFIK_NO_BACKEND = new Set([
	"Bad Gateway",
	"Service Unavailable",
	"Gateway Timeout",
]);

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

interface Identity {
	path: string;
	/** Text only this kind of app sends; null accepts any 2xx that is not Traefik's own page. */
	marker: string | null;
}

// How to recognize the app behind a host: the probe serves its environment,
// traefik/whoami prints "Hostname:" for the container that answered. A run-
// unique host routes only what this scenario configured, so the kind of app
// that answers is enough to tell it apart.
function identity(ctx: VerbContext, service: string): Identity {
	const image = ctx.state.get(`image:${service}`);
	if (typeof image === "string" && image.startsWith("traefik/whoami"))
		return { path: "/", marker: "Hostname:" };
	if (service === "probe") return { path: "/env.txt", marker: "HOSTNAME=" };
	return { path: "/", marker: null };
}

type Reading = "app" | "traefik-no-route" | "traefik-no-backend" | "other";

interface Reply {
	status: number;
	text: string;
}

async function request(
	ctx: VerbContext,
	url: string,
	label: string,
): Promise<Reply | null> {
	const action: WebGotoAction = {
		executor: "web",
		kind: "goto",
		// Asking for a response header is what makes Attest report the document's
		// status; the header's value is not used.
		payload: {
			path: url,
			timeoutMs: 15_000,
			label,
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
		// Refused, reset or timed out: no answer at all, which is neither the app
		// nor Traefik saying it has nothing to route.
		return null;
	}
}

function classify(reply: Reply, expected: Identity): Reading {
	if (reply.status === 404 && reply.text === TRAEFIK_NO_ROUTE)
		return "traefik-no-route";
	if (
		reply.status >= 502 &&
		reply.status <= 504 &&
		TRAEFIK_NO_BACKEND.has(reply.text)
	)
		return "traefik-no-backend";
	if (reply.status >= 200 && reply.status < 300) {
		if (expected.marker === null || reply.text.includes(expected.marker))
			return "app";
	}
	return "other";
}

interface Watch {
	host: string;
	settled: boolean;
	waitedMs: number;
	last: { status: number | null; reading: Reading | "no answer"; text: string };
}

/** Reads `http://<host>:<traefik port><path>` until `want` holds twice in a row, or time runs out. */
async function watch(
	ctx: VerbContext,
	service: string,
	host: string,
	want: (reading: Reading) => boolean,
	label: string,
): Promise<Watch> {
	const { traefik } = await slot(ctx, "ready");
	if (!traefik)
		throw new Error(
			"the ready instance has no Traefik port: run pnpm fixture:up",
		);
	const expected = identity(ctx, service);
	const url = `http://${host}:${new URL(traefik).port}${expected.path}`;
	const started = Date.now();
	let inARow = 0;
	let last: Watch["last"] = { status: null, reading: "no answer", text: "" };
	do {
		const reply = await request(ctx, url, label);
		const reading = reply ? classify(reply, expected) : "no answer";
		last = {
			status: reply?.status ?? null,
			reading,
			// Enough to tell a Traefik page from an app's reply in the report.
			text: reply?.text.slice(0, 80) ?? "",
		};
		inARow = reading !== "no answer" && want(reading) ? inARow + 1 : 0;
		if (inARow >= SETTLED_READINGS) break;
		await sleep(REREAD_MS);
	} while (Date.now() - started < ANSWER_WAIT_MS);
	return {
		host,
		settled: inARow >= SETTLED_READINGS,
		waitedMs: Date.now() - started,
		last,
	};
}

async function answersOn(ctx: VerbContext, service: string, host: string) {
	const seen = await watch(
		ctx,
		service,
		host,
		(reading) => reading === "app",
		`Open "${serviceName(ctx, service)}" on its domain`,
	);
	return { ...seen, answers: seen.settled };
}

export const verbs = {
	async variable(
		ctx: VerbContext,
		body: { service: string; name: string; value: string },
	) {
		if (body.service !== "probe")
			throw new Error(
				`only the demo "probe" app serves its environment, not "${body.service}"`,
			);
		const { traefik, probeHost } = await slot(ctx, "ready");
		if (!traefik || !probeHost)
			throw new Error(
				"the ready instance has no probe domain: run pnpm fixture:up",
			);
		const url = `http://${probeHost}:${new URL(traefik).port}/env.txt`;
		// What this scenario actually wrote (setVariable adds a run-unique
		// suffix), or the plain value when no earlier step set it.
		const written = ctx.state.get(`variable:${body.service}:${body.name}`);
		const expected = typeof written === "string" ? written : body.value;
		// pageText collapses whitespace, so read NAME=value pairs back out of it.
		const pattern = new RegExp(
			`(?:^|\\s)${body.name}=(.*?)(?=\\s[A-Z_][A-Z0-9_]*=|$)`,
		);
		const started = Date.now();
		let seen: string | null = null;
		do {
			await goto(ctx, url, "Open the probe's environment");
			const page = await pageText(ctx, "Read the probe's environment");
			seen = page.text.match(pattern)?.[1] ?? null;
			if (seen === expected) break;
			await sleep(REREAD_MS);
		} while (Date.now() - started < ROLLOUT_WAIT_MS);
		return {
			expected,
			seen,
			waitedMs: Date.now() - started,
			matches: seen === expected && expected.startsWith(body.value),
		};
	},

	async answers(ctx: VerbContext, body: { service: string; host: string }) {
		return answersOn(ctx, body.service, await hostFor(ctx, body.host));
	},

	async answersOnGenerated(ctx: VerbContext, body: { service: string }) {
		const generated = ctx.state.get(`generated:${body.service}`);
		if (typeof generated !== "string")
			throw new Error(
				`no generated domain was added to "${body.service}" in this scenario`,
			);
		return answersOn(ctx, body.service, generated);
	},

	/**
	 * Passes only when Traefik itself answers for the host (no route, or nothing
	 * behind the route): a refused connection or a timeout is not "the app
	 * stopped answering", it is Traefik or the network being down.
	 */
	async silent(ctx: VerbContext, body: { service: string; host: string }) {
		const host = await hostFor(ctx, body.host);
		const seen = await watch(
			ctx,
			body.service,
			host,
			(reading) =>
				reading === "traefik-no-route" || reading === "traefik-no-backend",
			`Open "${serviceName(ctx, body.service)}" on the domain it should no longer answer on`,
		);
		return { ...seen, silent: seen.settled };
	},
};

export const verbsMeta = {
	variable: { title: "Read a variable inside the running app" },
	answers: { title: "Open the app on its domain" },
	answersOnGenerated: { title: "Open the app on its generated domain" },
	silent: { title: "Check the app no longer answers on a domain" },
};
