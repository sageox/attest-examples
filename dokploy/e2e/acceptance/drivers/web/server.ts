import type { VerbContext, WebGotoAction } from "@sageox/attest";

import { fill, openApp, press, read, slot, target, waitFor } from "./ui.js";

// The Dokploy server itself: Web Server (settings/web-server.tsx) and the
// Docker page (/dashboard/docker). A restart is proven where a person sees it:
// the container's "Up N seconds" on the Docker page, read after the press and
// compared with the time since the press. A Reload that silently did nothing
// fails here instead of letting a "still answers" check pass for free.

const WEB_SERVER_CARD = "Reload or clean the web server.";
const DOCKER_FILTER = 'input[placeholder="Filter by name..."]';
// Dokploy comes back from its own restart in well under a minute on a warm
// instance; three minutes also covers pulling its image into a cold daemon.
const RESTART_WAIT_MS = 3 * 60_000;
const REREAD_MS = 3_000;

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Docker's own wording for how long a container has been up ("Up 12
 * seconds", "Up About a minute"), as the least number of seconds it can mean;
 * null when the container is not up.
 */
export function uptimeSeconds(status: string): number | null {
	const match = status.match(
		/^Up (Less than a second|About a minute|About an hour|(\d+) (second|minute|hour|day|week)s?)/i,
	);
	if (!match) return null;
	const phrase = match[1].toLowerCase();
	if (phrase === "less than a second") return 0;
	if (phrase === "about a minute") return 60;
	if (phrase === "about an hour") return 3600;
	const unit: Record<string, number> = {
		second: 1,
		minute: 60,
		hour: 3600,
		day: 86_400,
		week: 604_800,
	};
	return Number(match[2]) * unit[match[3].toLowerCase()];
}

/** Opens Web Server and presses one of its menus (Server, Traefik), scoped to its card. */
async function openWebServerMenu(
	ctx: VerbContext,
	menu: string,
): Promise<void> {
	const { url } = await slot(ctx, "ready");
	await openApp(
		ctx,
		`${url}/dashboard/settings/server`,
		'button[aria-haspopup="menu"]',
		"Open Web Server",
	);
	const button = await read<{ path: string | null }>(
		ctx,
		"html",
		`(root) => {
			const text = (el) => (el.innerText || "").replace(/\\s+/g, " ").trim();
			const buttons = [...root.querySelectorAll('button[aria-haspopup="menu"]')].filter((b) => text(b) === ${JSON.stringify(menu)} && b.closest("div.rounded-xl") && text(b.closest("div.rounded-xl")).includes(${JSON.stringify(WEB_SERVER_CARD)}));
			if (buttons.length !== 1) return { path: null };
			const parts = [];
			for (let e = buttons[0]; e && e.parentElement; e = e.parentElement) {
				parts.unshift(e.localName + ":nth-child(" + ([...e.parentElement.children].indexOf(e) + 1) + ")");
			}
			return { path: "html > " + parts.join(" > ") };
		}`,
		{
			type: "object",
			properties: { path: { anyOf: [{ type: "string" }, { type: "null" }] } },
			required: ["path"],
			additionalProperties: false,
		},
		`Find the ${menu} menu`,
	);
	if (!button?.path)
		throw new Error(`Web Server shows no single "${menu}" menu`);
	await press(ctx, button.path, `Open the ${menu} menu`);
}

/** Navigates without failing the step when Dokploy is down mid-restart; says whether it loaded. */
async function tryOpen(ctx: VerbContext, url: string): Promise<boolean> {
	const action: WebGotoAction = {
		executor: "web",
		kind: "goto",
		payload: { path: url, timeoutMs: 20_000, label: "Open the Docker page" },
	};
	try {
		const outcome = await ctx.dispatch(action);
		if (outcome.status !== "completed") return false;
	} catch {
		return false;
	}
	return waitFor(
		ctx,
		{ hydrated: DOCKER_FILTER },
		"Wait for the containers",
		20_000,
	);
}

type Row = { name: string; state: string; status: string };

/** The Docker page's containers whose name is `filter`, or that a swarm service named `filter` runs. */
async function containerRows(
	ctx: VerbContext,
	filter: string,
): Promise<Row[] | null> {
	const { url } = await slot(ctx, "ready");
	if (!(await tryOpen(ctx, `${url}/dashboard/docker`))) return null;
	// The table shows ten rows a page; the name filter keeps the ones wanted on it.
	await fill(
		ctx,
		DOCKER_FILTER,
		filter,
		`Filter the containers by "${filter}"`,
	);
	await sleep(500);
	const data = await read<{ rows: Row[] }>(
		ctx,
		"html",
		`(root) => {
			const text = (el) => (el.innerText || "").replace(/\\s+/g, " ").trim();
			// docker/show/columns.tsx: Name, State, Status, then image and ports
			return { rows: [...root.querySelectorAll("tbody tr")].filter((tr) => tr.cells.length >= 3).map((tr) => ({ name: text(tr.cells[0]), state: text(tr.cells[1]), status: text(tr.cells[2]) })) };
		}`,
		{
			type: "object",
			properties: {
				rows: {
					type: "array",
					items: {
						type: "object",
						properties: {
							name: { type: "string" },
							state: { type: "string" },
							status: { type: "string" },
						},
						required: ["name", "state", "status"],
						additionalProperties: false,
					},
				},
			},
			required: ["rows"],
			additionalProperties: false,
		},
		"Read the containers",
	);
	// A swarm service's containers are named <service>.<slot>.<task id>.
	return (data?.rows ?? []).filter(
		(row) =>
			row.name === filter ||
			(filter.endsWith(".") && row.name.startsWith(filter)),
	);
}

function pressedKey(container: string): string {
	return `server:pressed:${container}`;
}

export const verbs = {
	/** Web Server → Server → Reload: Dokploy updates its own service, which restarts it. */
	async restartDokploy(ctx: VerbContext) {
		await openWebServerMenu(ctx, "Server");
		ctx.state.set(pressedKey("dokploy."), Date.now());
		await press(
			ctx,
			target('[role="menuitem"]', { text: "Reload" }),
			"Press Reload",
		);
		return { pressed: true };
	},

	/** Web Server → Traefik → Reload, which restarts the dokploy-traefik container in the background. */
	async reloadTraefik(ctx: VerbContext) {
		await openWebServerMenu(ctx, "Traefik");
		ctx.state.set(pressedKey("dokploy-traefik"), Date.now());
		await press(
			ctx,
			target('[role="menuitem"]', { text: "Reload" }),
			"Press Reload",
		);
		// Shown once Dokploy's health check answers after the restart; reported, never relied on.
		const toast = await waitFor(
			ctx,
			{ textContains: "Traefik Reloaded" },
			"Wait for Dokploy to report the reload",
			60_000,
		);
		return { pressed: true, toast };
	},

	/**
	 * Re-reads the Docker page until the container runs and has been up for
	 * less time than has passed since Reload was pressed, or gives up.
	 */
	async restartedSince(ctx: VerbContext, body: { container: string }) {
		const pressedAt = ctx.state.get(pressedKey(body.container));
		if (typeof pressedAt !== "number")
			throw new Error(
				`nothing restarted "${body.container}" in this browser yet`,
			);
		const deadline = Date.now() + RESTART_WAIT_MS;
		let last: Row | null = null;
		let sincePress = 0;
		do {
			sincePress = Math.floor((Date.now() - pressedAt) / 1000);
			const rows = await containerRows(ctx, body.container);
			const running = (rows ?? []).filter((row) => row.state === "running");
			if (running.length > 0) {
				last = running.reduce((a, b) =>
					(uptimeSeconds(a.status) ?? Number.POSITIVE_INFINITY) <=
					(uptimeSeconds(b.status) ?? Number.POSITIVE_INFINITY)
						? a
						: b,
				);
				const up = uptimeSeconds(last.status);
				if (up !== null && up < sincePress)
					return {
						restarted: true,
						status: last.status,
						uptimeSeconds: up,
						sincePressSeconds: sincePress,
					};
			}
			await sleep(REREAD_MS);
		} while (Date.now() < deadline);
		return {
			restarted: false,
			status: last?.status ?? "no running container",
			uptimeSeconds: last ? uptimeSeconds(last.status) : null,
			sincePressSeconds: sincePress,
		};
	},
};

export const verbsMeta = {
	restartDokploy: { title: "Restart Dokploy from Web Server" },
	reloadTraefik: { title: "Reload Traefik from Web Server" },
	restartedSince: { title: "Read the container's uptime on the Docker page" },
};
