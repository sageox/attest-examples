import type { VerbContext } from "@sageox/attest";

import {
	ACTIVE_PANEL,
	confirm,
	fill,
	find,
	hostFor,
	locateInside,
	openApp,
	openService,
	openTab,
	press,
	read,
	slot,
	target,
	waitFor,
	waitForValue,
} from "./ui.js";

// A service's Domains tab (application/domains/show-domains.tsx): one card per
// domain, its host as a link, and on the card an edit button, a delete button
// and an on/off switch. The add and edit dialog is handle-domain.tsx.

const DIALOG = '[role="dialog"]';
const CARD = '[data-slot="card"]';
// The card's icon buttons carry no text; their hover colors are what tell
// them apart in show-domains.tsx (blue: edit, red: delete).
const EDIT_BUTTON = 'button[class*="hover:bg-blue-500/10"]';
const DELETE_BUTTON = 'button[class*="hover:bg-red-500/10"]';
const SWITCH = 'button[role="switch"]';
const SSLIP = ".sslip.io";

function hostLink(host: string) {
	return target(`${ACTIVE_PANEL} a`, { text: host });
}

async function openDomains(ctx: VerbContext, service: string): Promise<void> {
	await openService(ctx, service);
	await openTab(ctx, "Domains");
	// Either the list or the empty state offers Add Domain once domains loaded.
	await find(
		ctx,
		target("button", { text: "Add Domain" }),
		"Wait for the domains to load",
		20_000,
	);
}

async function switchState(
	ctx: VerbContext,
	host: string,
): Promise<"on" | "off" | null> {
	const path = await locateInside(
		ctx,
		hostLink(host),
		CARD,
		SWITCH,
		`the switch of "${host}"`,
	);
	const data = await read<{ checked: boolean }>(
		ctx,
		path,
		`(el) => ({ checked: el.getAttribute("aria-checked") === "true" })`,
		{
			type: "object",
			properties: { checked: { type: "boolean" } },
			required: ["checked"],
			additionalProperties: false,
		},
		`Read whether "${host}" is switched on`,
	);
	return data ? (data.checked ? "on" : "off") : null;
}

async function setEnabled(
	ctx: VerbContext,
	body: { service: string; host: string },
	want: "on" | "off",
) {
	const host = await hostFor(ctx, body.host);
	await openDomains(ctx, body.service);
	if ((await switchState(ctx, host)) !== want) {
		await press(
			ctx,
			await locateInside(
				ctx,
				hostLink(host),
				CARD,
				SWITCH,
				`the switch of "${host}"`,
			),
			`Switch "${host}" ${want}`,
		);
		await waitFor(
			ctx,
			{ textContains: want === "on" ? "Domain enabled" : "Domain disabled" },
			"Wait for Dokploy to confirm",
		);
	}
	const deadline = Date.now() + 15_000;
	let now = await switchState(ctx, host);
	while (now !== want && Date.now() < deadline) {
		await new Promise((resolve) => setTimeout(resolve, 500));
		now = await switchState(ctx, host);
	}
	return { host, switched: now === want };
}

/** Fills the open domain dialog's host (unless generated) and port, and presses its submit button. */
async function submitDialog(
	ctx: VerbContext,
	fields: { host?: string; port: string },
	submit: "Create" | "Update",
): Promise<boolean> {
	if (fields.host !== undefined)
		await fill(
			ctx,
			`${DIALOG} input[name="host"]`,
			fields.host,
			"Type the host",
		);
	await fill(
		ctx,
		`${DIALOG} input[name="port"]`,
		fields.port,
		"Type the container port",
	);
	await press(
		ctx,
		target(`${DIALOG} button[type="submit"]`, { text: submit }),
		`Press ${submit}`,
	);
	return waitFor(
		ctx,
		{ textContains: submit === "Create" ? "Domain Created" : "Domain Updated" },
		"Wait for Dokploy to confirm the domain",
	);
}

async function listed(
	ctx: VerbContext,
	host: string,
	timeoutMs: number,
): Promise<boolean> {
	return (
		(await find(
			ctx,
			hostLink(host),
			`Find "${host}" in the list`,
			timeoutMs,
		)) !== null
	);
}

export const verbs = {
	async add(
		ctx: VerbContext,
		body: { service: string; host: string; port: string },
	) {
		const host = await hostFor(ctx, body.host);
		await openDomains(ctx, body.service);
		await press(
			ctx,
			target("button", { text: "Add Domain" }),
			"Press Add Domain",
		);
		const created = await submitDialog(
			ctx,
			{ host, port: body.port },
			"Create",
		);
		return { created, listed: await listed(ctx, host, 15_000), host };
	},

	async changeHost(
		ctx: VerbContext,
		body: { service: string; host: string; newHost: string },
	) {
		const from = await hostFor(ctx, body.host);
		const to = await hostFor(ctx, body.newHost);
		await openDomains(ctx, body.service);
		await press(
			ctx,
			await locateInside(
				ctx,
				hostLink(from),
				CARD,
				EDIT_BUTTON,
				`edit "${from}"`,
			),
			`Edit "${from}"`,
		);
		// The dialog loads the domain and then resets the form to it; typing
		// before that lands would be overwritten.
		const loaded = await waitForValue(
			ctx,
			`${DIALOG} input[name="host"]`,
			(value) => value === from,
			"Wait for the domain to load into the form",
		);
		if (loaded !== from)
			throw new Error(
				`the edit form never showed "${from}" (it showed "${loaded}")`,
			);
		const port = await waitForValue(
			ctx,
			`${DIALOG} input[name="port"]`,
			(value) => value !== "",
			"Read the port",
		);
		const updated = await submitDialog(
			ctx,
			{ host: to, port: port ?? "" },
			"Update",
		);
		return { updated, listed: await listed(ctx, to, 15_000), from, to };
	},

	async remove(ctx: VerbContext, body: { service: string; host: string }) {
		const host = await hostFor(ctx, body.host);
		await openDomains(ctx, body.service);
		await press(
			ctx,
			await locateInside(
				ctx,
				hostLink(host),
				CARD,
				DELETE_BUTTON,
				`delete "${host}"`,
			),
			`Delete "${host}"`,
		);
		await confirm(ctx, "Confirm the delete");
		const deleted = await waitFor(
			ctx,
			{ textContains: "Domain deleted successfully" },
			"Wait for Dokploy to confirm the delete",
		);
		return { deleted, host };
	},

	async disable(ctx: VerbContext, body: { service: string; host: string }) {
		return setEnabled(ctx, body, "off");
	},

	async enable(ctx: VerbContext, body: { service: string; host: string }) {
		return setEnabled(ctx, body, "on");
	},

	/**
	 * Generated sslip.io names embed the IP Dokploy believes is its own (Web
	 * Server settings). A Dokploy reached only on a private network, as here,
	 * must be told that address first, which is what its own warning in the
	 * domain dialog asks the user to do.
	 */
	async setServerIp(ctx: VerbContext) {
		const { url } = await slot(ctx, "ready");
		const address = new URL(url).hostname;
		await openApp(
			ctx,
			`${url}/dashboard/settings/server`,
			'button[aria-haspopup="menu"]',
			"Open Web Server",
		);
		await press(
			ctx,
			target("button", { text: "Server" }),
			"Open the Server menu",
		);
		await press(
			ctx,
			target('[role="menuitem"]', { text: "Update Server IP" }),
			"Choose Update Server IP",
		);
		await fill(
			ctx,
			`${DIALOG} input[name="serverIp"]`,
			address,
			"Type the address",
		);
		await press(
			ctx,
			target(`${DIALOG} button[type="submit"]`, { text: "Update" }),
			"Press Update",
		);
		const updated = await waitFor(
			ctx,
			{ textContains: "Server IP Updated" },
			"Wait for Dokploy to confirm the address",
		);
		return { updated, address };
	},

	async addGenerated(
		ctx: VerbContext,
		body: { service: string; port: string },
	) {
		await openDomains(ctx, body.service);
		await press(
			ctx,
			target("button", { text: "Add Domain" }),
			"Press Add Domain",
		);
		// The dice button beside the host field (handle-domain.tsx) asks the
		// server for a name and writes it into the field. The input sits in a
		// wrapper of its own (ui/input.tsx), so the button is its wrapper's sibling.
		await press(
			ctx,
			target(`${DIALOG} div:has(> div > input[name="host"]) > button`),
			"Generate a domain",
		);
		const generated = await waitForValue(
			ctx,
			`${DIALOG} input[name="host"]`,
			(value) => value.endsWith(SSLIP),
			"Wait for the generated host",
		);
		if (!generated?.endsWith(SSLIP))
			throw new Error(
				`no generated host appeared (the field holds "${generated}")`,
			);
		ctx.state.set(`generated:${body.service}`, generated);
		const created = await submitDialog(ctx, { port: body.port }, "Create");
		return { created, host: generated };
	},

	/** Opens the Domains tab afresh and reports how the domain is listed. */
	async listing(ctx: VerbContext, body: { service: string; host: string }) {
		const host = await hostFor(ctx, body.host);
		await openDomains(ctx, body.service);
		const shown = await listed(ctx, host, 5_000);
		return {
			host,
			listed: shown,
			state: shown ? await switchState(ctx, host) : null,
		};
	},

	async generatedListing(
		ctx: VerbContext,
		body: { service: string; suffix: string },
	) {
		const generated = ctx.state.get(`generated:${body.service}`);
		if (typeof generated !== "string")
			throw new Error(
				`no generated domain was added to "${body.service}" in this scenario`,
			);
		await openDomains(ctx, body.service);
		return {
			host: generated,
			listed: await listed(ctx, generated, 5_000),
			endsWithSuffix: generated.endsWith(body.suffix),
		};
	},
};

export const verbsMeta = {
	add: { title: "Add a domain" },
	changeHost: { title: "Change a domain's host" },
	remove: { title: "Delete a domain" },
	disable: { title: "Switch a domain off" },
	enable: { title: "Switch a domain on" },
	setServerIp: { title: "Set the server IP" },
	addGenerated: { title: "Add a generated domain" },
	listing: { title: "Read how a domain is listed" },
	generatedListing: { title: "Read the generated domain in the list" },
};
