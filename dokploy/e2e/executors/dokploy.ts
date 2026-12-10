import type {
	ExecutorContext,
	InteractionAction,
	InteractionExecutorFactory,
	JsonObject,
	RawOf,
} from "@sageox/attest";

// Driver verbs cannot read session env; only executors can. This executor is
// the one place that turns a fixture slot into the address of the instance
// the scenario leased, and that types a credential without the value ever
// passing through driver code.
//
// It also types into Dokploy's code editors (environment, compose, Traefik):
// they are CodeMirror contenteditable surfaces, which Attest's built-in `fill`
// does not accept. Text goes in as TRUSTED input over CDP (Input.insertText,
// a real Select All key press), never as a scripted value, so a read-only or
// disabled editor refuses it exactly as it would refuse a person.

export type DokployAction = InteractionAction<
	"dokploy",
	"slot" | "account" | "typeSecret" | "insertText" | "selectAll",
	JsonObject,
	JsonObject
>;

type Cdp = {
	send(
		method: string,
		params?: Record<string, unknown>,
	): Promise<Record<string, unknown>>;
};

const SLOT_ENV: Record<string, { url: string; traefik: string | null }> = {
	fresh: { url: "DOKPLOY_URL_FRESH", traefik: null },
	onboarding: { url: "DOKPLOY_URL_ONBOARDING", traefik: null },
	ready: { url: "DOKPLOY_URL_READY", traefik: "DOKPLOY_TRAEFIK_URL_READY" },
};

const ACCOUNT_ENV: Record<string, { email: string; password: string }> = {
	owner: { email: "DOKPLOY_OWNER_EMAIL", password: "DOKPLOY_OWNER_PASSWORD" },
	member: {
		email: "DOKPLOY_MEMBER_EMAIL",
		password: "DOKPLOY_MEMBER_PASSWORD",
	},
};

const TYPEABLE_ENV = new Set(
	Object.values(ACCOUNT_ENV).map((names) => names.password),
);

export const createDokployExecutor: InteractionExecutorFactory<
	JsonObject,
	DokployAction
> = (_config, resources) => {
	const env = resources.env as Readonly<Record<string, string | undefined>>;
	const browser = resources.require("browser") as unknown as {
		dryRun: boolean;
		page: { cdpSession: Cdp | null } | null;
	};

	function required(name: string, hint: string): string {
		const value = env[name];
		if (!value) throw new Error(`${name} is not set: ${hint}`);
		return value;
	}

	function cdpSession(): Cdp {
		const cdp = browser.page?.cdpSession;
		if (browser.dryRun || !cdp)
			throw new Error("dokploy needs the real session browser (not --dry-run)");
		return cdp;
	}

	async function selectAll(cdp: Cdp) {
		// The session browser runs on Linux, so Select All is Control+A.
		for (const type of ["rawKeyDown", "keyUp"] as const) {
			await cdp.send("Input.dispatchKeyEvent", {
				type,
				modifiers: 2,
				key: "a",
				code: "KeyA",
				windowsVirtualKeyCode: 65,
				commands: type === "rawKeyDown" ? ["selectAll"] : [],
			});
		}
	}

	return {
		id: "dokploy",
		async execute<A extends DokployAction>(action: A, ctx: ExecutorContext) {
			ctx.signal.throwIfAborted();
			const payload = action.payload as {
				slot?: string;
				account?: string;
				name?: string;
				text?: string;
			};
			const up = "run `pnpm fixture:up` before attest exec";

			if (action.kind === "slot") {
				const names = SLOT_ENV[payload.slot ?? ""];
				if (!names) throw new Error(`unknown slot "${String(payload.slot)}"`);
				const url = required(names.url, up);
				const traefik = names.traefik ? (env[names.traefik] ?? null) : null;
				const probeHost =
					payload.slot === "ready" ? (env.DOKPLOY_PROBE_HOST ?? null) : null;
				return {
					status: "completed",
					raw: { url, traefik, probeHost } as RawOf<A>,
				};
			}

			if (action.kind === "account") {
				const names = ACCOUNT_ENV[payload.account ?? ""];
				if (!names)
					throw new Error(`unknown account "${String(payload.account)}"`);
				return {
					status: "completed",
					raw: { email: required(names.email, up) } as RawOf<A>,
				};
			}

			const cdp = cdpSession();

			if (action.kind === "selectAll") {
				await selectAll(cdp);
				return { status: "completed", raw: { ok: true } as RawOf<A> };
			}

			if (action.kind === "insertText") {
				await cdp.send("Input.insertText", { text: payload.text ?? "" });
				return { status: "completed", raw: { ok: true } as RawOf<A> };
			}

			if (action.kind === "typeSecret") {
				const name = payload.name ?? "";
				if (!TYPEABLE_ENV.has(name))
					throw new Error(`${name} is not a typeable credential`);
				await cdp.send("Input.insertText", { text: required(name, up) });
				return { status: "completed", raw: { ok: true } as RawOf<A> };
			}

			throw new Error(`dokploy: unknown action ${String(action.kind)}`);
		},
	};
};
