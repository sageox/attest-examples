import type { JsonObject, VerbContext } from "@sageox/attest";

import { loadedDeploymentRows } from "./applications.js";
import {
	ACTIVE_PANEL,
	openService,
	openTab,
	press,
	read,
	waitFor,
} from "./ui.js";

// A deployment's log (application/deployments/show-deployment.tsx): "View" on
// a row opens a dialog that streams the log file over a WebSocket into a list
// of lines, with a "<n> lines" badge. Below 5000 lines every line stays in the
// page; the list follows the end of the log as it grows.

const LOG = '[role="dialog"] .custom-logs-scrollbar';
// A Docker-image deployment is a pull, and its log ends on the pull finishing
// (packages/server/src/utils/providers/docker.ts). The log opens with
// "Initializing deployment", then the line that names the image being pulled.
const LOG_OPENING = "Initializing deployment";
const PULL_STARTED = /^Pulling \S+/;

/** Whether the log holds its opening lines, so its start was not cut off. */
function startsWithPull(lines: string[]): boolean {
	const pull = lines[0] === LOG_OPENING ? lines[1] : lines[0];
	return PULL_STARTED.test(pull ?? "");
}
const PULL_FINISHED = "Pulling image completed";
const PULL_FAILED = "Pulling image failed";
// A log still streaming in is read again until it stops changing.
const LOG_WAIT_MS = 30_000;
const STEADY_MS = 2_000;

interface LogView extends JsonObject {
	lines: string[];
	lastInView: boolean;
	badge: string;
}

async function readLog(ctx: VerbContext): Promise<LogView | null> {
	return read<LogView>(
		ctx,
		LOG,
		`(list) => {
			const lines = [...list.querySelectorAll("span.font-mono")].map((el) => (el.innerText || "").trim());
			const last = list.querySelectorAll("span.font-mono");
			const lastEl = last[last.length - 1];
			const box = list.getBoundingClientRect();
			const lastBox = lastEl ? lastEl.getBoundingClientRect() : null;
			const lastInView = !!lastBox && lastBox.bottom <= box.bottom + 2 && lastBox.top >= box.top - 2;
			const badge = (list.closest('[role="dialog"]')?.innerText.match(/\\d+ lines/) || [""])[0];
			return { lines, lastInView, badge };
		}`,
		{
			type: "object",
			properties: {
				lines: { type: "array", items: { type: "string" } },
				lastInView: { type: "boolean" },
				badge: { type: "string" },
			},
			required: ["lines", "lastInView", "badge"],
			additionalProperties: false,
		},
		"Read the deployment log",
	);
}

/** Reads the open log until it has lines and has stopped growing, or time runs out. */
async function settledLog(ctx: VerbContext): Promise<LogView | null> {
	const deadline = Date.now() + LOG_WAIT_MS;
	let last: LogView | null = null;
	let steadySince = Date.now();
	do {
		const now = await readLog(ctx);
		if (!last || !now || now.lines.length !== last.lines.length)
			steadySince = Date.now();
		last = now;
		if (last && last.lines.length > 0 && Date.now() - steadySince >= STEADY_MS)
			return last;
		await new Promise((resolve) => setTimeout(resolve, 500));
	} while (Date.now() < deadline);
	return last;
}

async function openNewest(ctx: VerbContext, service: string) {
	await openService(ctx, service);
	await openTab(ctx, "Deployments");
	const rows = await loadedDeploymentRows(ctx);
	const newest = rows[0];
	if (!newest) throw new Error(`"${service}" has no deployments to open`);
	await press(
		ctx,
		await viewButton(ctx, newest.status),
		"View the newest deployment",
	);
	const opened = await waitFor(
		ctx,
		{ selector: LOG },
		"Wait for the deployment log",
		15_000,
	);
	return { opened, status: newest.status };
}

// A finished row holds several buttons (View, Delete, Rollback); View is the
// one a person reads the log with. `status` arrives lowercased (deploymentRows)
// while the page capitalises it, so the row is matched without case.
async function viewButton(ctx: VerbContext, status: string): Promise<string> {
	const data = await read<{ path: string | null }>(
		ctx,
		ACTIVE_PANEL,
		`(panel) => {
			const span = [...panel.querySelectorAll("span")].find((el) => (el.innerText || "").trim().toLowerCase() === ${JSON.stringify(`1. ${status}`)});
			const row = span && span.closest("div.rounded-lg");
			const view = row && [...row.querySelectorAll("button")].find((b) => (b.innerText || "").trim() === "View");
			if (!view) return { path: null };
			const parts = [];
			for (let el = view; el && el.parentElement; el = el.parentElement) {
				parts.unshift(el.localName + ":nth-child(" + ([...el.parentElement.children].indexOf(el) + 1) + ")");
			}
			return { path: "html > " + parts.join(" > ") };
		}`,
		{
			type: "object",
			properties: { path: { anyOf: [{ type: "string" }, { type: "null" }] } },
			required: ["path"],
			additionalProperties: false,
		},
		"Find View on the newest deployment",
	);
	if (!data?.path) throw new Error("the newest deployment offers no View");
	return data.path;
}

/** The line that names `image` together with why it could not be pulled, never the "Pulling <image>" line itself. */
function reasonLine(lines: string[], image: string): string | null {
	const tag = image.includes(":")
		? image.slice(image.lastIndexOf(":") + 1)
		: image;
	return (
		lines.find(
			(line) =>
				!PULL_STARTED.test(line) &&
				(line.includes(image) || line.includes(tag)) &&
				/not found|manifest unknown|does not exist|pull access denied|error/i.test(
					line,
				),
		) ?? null
	);
}

export const verbs = {
	async openLatest(ctx: VerbContext, body: { service: string }) {
		return openNewest(ctx, body.service);
	},

	/** Reads the log that is open now, start to end. */
	async readThrough(ctx: VerbContext) {
		const log = await settledLog(ctx);
		const lines = log?.lines ?? [];
		return {
			lineCount: lines.length,
			hasLines: lines.length > 0,
			badge: log?.badge ?? "",
			first: lines[0] ?? null,
			last: lines.at(-1) ?? null,
			startsWithPull: startsWithPull(lines),
			endsFinished: (lines.at(-1) ?? "").includes(PULL_FINISHED),
			lastInView: log?.lastInView ?? false,
		};
	},

	/** Opens the newest deployment and reads its log through to the end. */
	async newestLog(ctx: VerbContext, body: { service: string }) {
		const { status } = await openNewest(ctx, body.service);
		return { status, ...(await verbs.readThrough(ctx)) };
	},

	/**
	 * Opens the newest deployment and looks for the line that says which image
	 * could not be pulled. `image` defaults to the one this scenario last set.
	 */
	async failureReason(
		ctx: VerbContext,
		body: { service: string; image?: string },
	) {
		const remembered = ctx.state.get(`image:${body.service}`);
		const image =
			body.image ?? (typeof remembered === "string" ? remembered : null);
		if (!image)
			throw new Error(`no image was set on "${body.service}" in this scenario`);
		const { status } = await openNewest(ctx, body.service);
		const lines = (await settledLog(ctx))?.lines ?? [];
		const reason = reasonLine(lines, image);
		return {
			status,
			image,
			reason,
			namesImage: reason !== null,
			pullFailed: lines.some((line) => line.includes(PULL_FAILED)),
		};
	},
};

export const verbsMeta = {
	openLatest: { title: "Open the newest deployment" },
	readThrough: { title: "Read the open deployment log to its end" },
	newestLog: { title: "Read the newest deployment's log" },
	failureReason: { title: "Find why the newest deployment failed" },
};
