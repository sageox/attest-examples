import type { JsonObject, VerbContext } from "@sageox/attest";

import {
	ACTIVE_PANEL,
	confirm,
	fill,
	find,
	openProject,
	openService,
	openTab,
	press,
	read,
	rememberService,
	replaceEditorText,
	type ServiceKind,
	slot,
	target,
	unique,
	waitFor,
	waitForPath,
} from "./ui.js";

// An application's page: /dashboard/project/<id>/environment/<id>/services/
// application/<id>, with tabs General, Environment, Domains, Deployments,
// Logs, Advanced... Navigation goes the way a person goes (Projects, the
// project card, the service card, the tab), never by id.

const DEPLOY_TIMEOUT_MS = 5 * 60_000;
const POLL_MS = 2_000;
const ENV_FORM = "form:has(.cm-editor)";
// Database pages deploy through a log drawer instead of a Deployments tab; the
// server's last line for a good deploy is this (postgres/general/
// show-general-postgres.tsx, and the same for every database type).
const DATABASE_DONE = "Deployment completed successfully!";
const FINISHED = new Set(["done", "error", "cancelled"]);

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface DeploymentRow extends JsonObject {
	position: number;
	status: string;
	/** The row's text without its position and its "x minutes ago", so a row is recognizable after it moves down. */
	signature: string;
}

/** The Deployments tab's rows, newest first as Dokploy lists them (show-deployments.tsx). */
export async function deploymentRows(
	ctx: VerbContext,
): Promise<DeploymentRow[]> {
	const data = await read<{ rows: DeploymentRow[] }>(
		ctx,
		"html",
		`(root) => {
			const ago = /\\b(?:in )?(?:less than a minute|(?:about |over |almost )?\\d+ (?:second|minute|hour|day|month|year)s?)(?: ago)?\\b/gi;
			const panel = root.querySelector(${JSON.stringify(ACTIVE_PANEL)});
			if (!panel) return { rows: [] };
			const rows = [];
			for (const span of panel.querySelectorAll("span")) {
				const m = (span.innerText || "").trim().match(/^(\\d+)\\.\\s+([a-z]+)$/i);
				if (!m) continue;
				const row = span.closest("div.rounded-lg") || span.parentElement;
				const signature = (row.innerText || "").replace(ago, "").replace(/\\s+/g, " ").trim().replace(/^\\d+\\.\\s+/, "");
				rows.push({ position: Number(m[1]), status: m[2].toLowerCase(), signature });
			}
			return { rows };
		}`,
		{
			type: "object",
			properties: {
				rows: {
					type: "array",
					items: {
						type: "object",
						properties: {
							position: { type: "number" },
							status: { type: "string" },
							signature: { type: "string" },
						},
						required: ["position", "status", "signature"],
						additionalProperties: false,
					},
				},
			},
			required: ["rows"],
			additionalProperties: false,
		},
		"Read the deployments",
	);
	return data?.rows ?? [];
}

/**
 * The rows once the tab has loaded them. Read too early, an app with
 * deployments looks like one with none, and its old newest row would then
 * pass for a new deployment.
 */
export async function loadedDeploymentRows(
	ctx: VerbContext,
): Promise<DeploymentRow[]> {
	const deadline = Date.now() + 20_000;
	do {
		const rows = await deploymentRows(ctx);
		if (rows.length > 0) return rows;
		if (
			await waitFor(
				ctx,
				{ textContains: "No deployments found" },
				"Check whether there are no deployments yet",
				1_000,
			)
		)
			return [];
	} while (Date.now() < deadline);
	throw new Error("the Deployments tab never finished loading");
}

// Dokploy lists only the last 10 deployments, so once an app has 10 a new one
// does not grow the list: it pushes every row down one place. A new deployment
// on top is a list whose rows from the second on are the old rows from the
// first on. A deployment that showed up anywhere else is not "newest first".
function newOnTop(before: DeploymentRow[], now: DeploymentRow[]): boolean {
	if (now.length === 0) return false;
	if (before.length === 0) return true;
	const unchanged =
		now.length === before.length &&
		now.every((row, i) => row.signature === before[i]?.signature);
	if (unchanged) return false;
	return now.slice(1).every((row, i) => row.signature === before[i]?.signature);
}

interface DeployRecord extends JsonObject {
	onTop: boolean;
	status: string;
	signature: string;
}

function deployRecords(ctx: VerbContext, service: string): DeployRecord[] {
	const records = ctx.state.get(`deploys:${service}`);
	return Array.isArray(records) ? (records as DeployRecord[]) : [];
}

async function deployFromDeploymentsTab(ctx: VerbContext, service: string) {
	await openTab(ctx, "Deployments");
	const before = await loadedDeploymentRows(ctx);
	await openTab(ctx, "General");
	await press(ctx, target("button", { text: "Deploy" }), "Press Deploy");
	await confirm(ctx, "Confirm the deploy");
	// Dokploy opens the Deployments tab by itself once the deploy is queued;
	// opening it here too covers a build that never navigates.
	const { url } = await slot(ctx, "ready");
	const moved = await waitForPath(
		ctx,
		url,
		"/dashboard/project/.+[?&]tab=deployments",
		"Wait for Dokploy to show the deployments",
		20_000,
	);
	if (!moved) await openTab(ctx, "Deployments");
	const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
	let now = before;
	let onTop = false;
	while (Date.now() < deadline) {
		now = await deploymentRows(ctx);
		onTop ||= newOnTop(before, now);
		const top = now[0]?.status;
		if (onTop && top && FINISHED.has(top)) break;
		await sleep(POLL_MS);
	}
	const record: DeployRecord = {
		onTop,
		status: onTop ? (now[0]?.status ?? "none") : "none",
		signature: now[0]?.signature ?? "",
	};
	ctx.state.set(`deploys:${service}`, [...deployRecords(ctx, service), record]);
	return { started: onTop, status: record.status, onTop, kind: "listed" };
}

async function databaseDrawerText(ctx: VerbContext): Promise<string> {
	const data = await read<{ text: string }>(
		ctx,
		"html",
		`(root) => ({ text: [...root.querySelectorAll('[role="dialog"]')].map((d) => d.innerText || "").join("\\n") })`,
		{
			type: "object",
			properties: { text: { type: "string" } },
			required: ["text"],
			additionalProperties: false,
		},
		"Read the deployment log drawer",
	);
	return data?.text ?? "";
}

async function deployDatabase(ctx: VerbContext) {
	await press(ctx, target("button", { text: "Deploy" }), "Press Deploy");
	await confirm(ctx, "Confirm the deploy");
	const opened = await find(
		ctx,
		target('[role="dialog"] h2', { text: "Deployment Logs" }),
		"Wait for the deployment log drawer",
		30_000,
	);
	const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
	let status = "none";
	while (opened && Date.now() < deadline) {
		const text = await databaseDrawerText(ctx);
		if (text.includes(DATABASE_DONE)) status = "done";
		else if (/(^|\n)Error: /.test(text)) status = "error";
		if (status !== "none") break;
		await sleep(POLL_MS);
	}
	return {
		started: opened !== null,
		status,
		onTop: opened !== null,
		kind: "drawer",
	};
}

async function readHidden(ctx: VerbContext): Promise<boolean> {
	const shown = await read<{ hidden: boolean }>(
		ctx,
		ACTIVE_PANEL,
		`(panel) => ({ hidden: panel.querySelector("button[aria-pressed]")?.getAttribute("aria-pressed") === "true" })`,
		{
			type: "object",
			properties: { hidden: { type: "boolean" } },
			required: ["hidden"],
			additionalProperties: false,
		},
		"Read whether the variables are hidden",
	);
	return shown?.hidden ?? false;
}

// Works for applications, compose services and databases: each offers Start
// only while stopped and Stop otherwise (application/general/show.tsx, compose/
// general/actions.tsx, postgres/general/show-general-postgres.tsx). Their
// toasts name the service type ("PostgreSQL stopped successfully"), so the
// button swap is what the step waits on.
async function startOrStop(
	ctx: VerbContext,
	service: string,
	verb: "Start" | "Stop",
) {
	await openService(ctx, service);
	await openTab(ctx, "General");
	await press(ctx, target("button", { text: verb }), `Press ${verb}`);
	await confirm(ctx, `Confirm ${verb}`);
	const other = verb === "Stop" ? "Start" : "Stop";
	const swapped =
		(await find(
			ctx,
			target("button", { text: other }),
			`Wait for ${other} to be offered`,
			60_000,
		)) !== null;
	const confirmed = await waitFor(
		ctx,
		{
			textContains:
				verb === "Stop" ? "stopped successfully" : "started successfully",
		},
		"Read Dokploy's confirmation",
		5_000,
	);
	return { swapped, confirmed };
}

export const verbs = {
	async add(ctx: VerbContext, body: { service: string; project: string }) {
		const name = unique(body.service);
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
		const listed =
			(await find(
				ctx,
				target('a[href*="/services/application/"] *', { text: name }),
				"Wait for the new application in the project",
				30_000,
			)) !== null;
		if (listed) rememberService(ctx, body.service, name, body.project);
		return { created: listed, name };
	},

	async setDockerImage(
		ctx: VerbContext,
		body: { service: string; image: string },
	) {
		const form = 'form:has(input[name="dockerImage"])';
		await openService(ctx, body.service);
		await openTab(ctx, "General");
		await press(
			ctx,
			target('[role="tab"]', { text: "Docker" }),
			"Choose the Docker source",
		);
		await fill(
			ctx,
			`${form} input[name="dockerImage"]`,
			body.image,
			"Type the image",
		);
		await press(
			ctx,
			target(`${form} button[type="submit"]`, { text: "Save" }),
			"Save the source",
		);
		const saved = await waitFor(
			ctx,
			{ textContains: "Docker Provider Saved" },
			"Wait for the source to be saved",
		);
		if (saved) ctx.state.set(`image:${body.service}`, body.image);
		return { saved };
	},

	async setVariable(
		ctx: VerbContext,
		body: { service: string; name: string; value: string },
	) {
		await openService(ctx, body.service);
		await openTab(ctx, "Environment");
		// The variables start hidden behind an eye toggle; on a compose page the
		// toggle sits in the card header, outside the form, and the editor is
		// read-only until it is pressed.
		if (await readHidden(ctx))
			await press(
				ctx,
				`${ACTIVE_PANEL} button[aria-pressed]`,
				"Show the variables",
			);
		const current = await read<{ text: string }>(
			ctx,
			`${ENV_FORM} .cm-content`,
			// An empty editor shows placeholder lines ("NODE_ENV=production") inside
			// its content; they are not variables and must not be saved as ones.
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
			"Read the current variables",
		);
		const kept = (current?.text ?? "")
			.split("\n")
			.map((line) => line.trimEnd())
			.filter((line) => line !== "" && !line.startsWith(`${body.name}=`));
		// A run-unique suffix: the ready instance keeps what earlier runs set, and
		// a value left from one of them would let a broken save pass the check.
		const written = `${body.value} ${Math.random().toString(36).slice(2, 8)}`;
		ctx.state.set(`variable:${body.service}:${body.name}`, written);
		await replaceEditorText(
			ctx,
			ENV_FORM,
			[...kept, `${body.name}=${written}`].join("\n"),
			"the variables",
		);
		await press(
			ctx,
			target(`${ENV_FORM} button[type="submit"]`, { text: "Save" }),
			"Save the variables",
		);
		const saved = await waitFor(
			ctx,
			{ textContains: "Environments Added" },
			"Wait for the save to be confirmed",
			15_000,
		);
		return { saved, written };
	},

	/**
	 * Deploys any service and waits for the outcome. Applications and compose
	 * services list deployments in a Deployments tab; databases stream the
	 * deploy into a drawer instead.
	 */
	async deploy(ctx: VerbContext, body: { service: string }) {
		const { kind } = await openService(ctx, body.service);
		const listed: ServiceKind[] = ["application", "compose"];
		if (listed.includes(kind))
			return deployFromDeploymentsTab(ctx, body.service);
		return deployDatabase(ctx);
	},

	async stop(ctx: VerbContext, body: { service: string }) {
		return startOrStop(ctx, body.service, "Stop");
	},

	async start(ctx: VerbContext, body: { service: string }) {
		return startOrStop(ctx, body.service, "Start");
	},

	async openTab(ctx: VerbContext, body: { service: string; tab: string }) {
		await openService(ctx, body.service);
		await openTab(ctx, body.tab);
		return { opened: true };
	},

	async newestDeployment(ctx: VerbContext, body: { service: string }) {
		await openService(ctx, body.service);
		await openTab(ctx, "Deployments");
		const rows = await loadedDeploymentRows(ctx);
		return { status: rows[0]?.status ?? "none", count: rows.length };
	},

	/**
	 * The two newest rows, and whether each was the deployment this scenario's
	 * own deploy steps put on top: the second row must be the first deploy,
	 * pushed down by the second.
	 */
	async lastTwoDeployments(ctx: VerbContext, body: { service: string }) {
		await openService(ctx, body.service);
		await openTab(ctx, "Deployments");
		const rows = await loadedDeploymentRows(ctx);
		const records = deployRecords(ctx, body.service).slice(-2);
		const [first, second] = records;
		return {
			newest: rows[0]?.status ?? "none",
			previous: rows[1]?.status ?? "none",
			deployedTwice: records.length === 2,
			bothStartedOnTop: records.length === 2 && records.every((r) => r.onTop),
			previousIsFirstDeploy:
				first !== undefined &&
				second !== undefined &&
				rows[0]?.signature === second.signature &&
				rows[1]?.signature === first.signature,
		};
	},
};

export const verbsMeta = {
	add: { title: "Add an application to a project" },
	setDockerImage: { title: "Deploy from a Docker image" },
	setVariable: { title: "Set an environment variable" },
	deploy: { title: "Deploy and wait for the result" },
	stop: { title: "Stop the app" },
	start: { title: "Start the app" },
	openTab: { title: "Open a tab of a service" },
	newestDeployment: { title: "Read the newest deployment" },
	lastTwoDeployments: { title: "Read the two newest deployments" },
};
