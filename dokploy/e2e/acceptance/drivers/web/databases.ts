import type { VerbContext } from "@sageox/attest";

import {
	addComposeDomain,
	createCompose,
	saveComposeFile,
	throughTraefik,
} from "./compose.js";
import {
	fill,
	find,
	hostFor,
	openProject,
	openService,
	openTab,
	press,
	read,
	rememberService,
	target,
	unique,
	waitForValue,
} from "./ui.js";

// A database's page (services/<engine>/<id>): its General tab shows the
// Internal Credentials card with the "Internal Connection URL" another service
// in the same environment uses (<engine>/general/show-internal-*-credentials.tsx).
// The create dialog is project/add-database.tsx.

const DIALOG = '[role="dialog"]';

type Engine = "postgres" | "mysql" | "mariadb" | "mongo" | "redis" | "libsql";

// The names the create dialog shows, and the radio each selects.
const ENGINES: Record<string, Engine> = {
	PostgreSQL: "postgres",
	MySQL: "mysql",
	MariaDB: "mariadb",
	MongoDB: "mongo",
	Redis: "redis",
	libSQL: "libsql",
};

// How long a client keeps retrying while a fresh database initialises
// (MySQL and MongoDB take tens of seconds on first boot), and how long the
// check waits for its answer: the retries plus pulling a client image.
const CLIENT_TRIES = 90;
const READ_BACK_MS = 5 * 60_000;
const REREAD_MS = 3_000;

interface Client {
	/** The same image as the database, so its own client is there and already pulled. */
	image: string;
	/** Shell lines that set up anything the two commands need. */
	setup: string[];
	write: string;
	read: string;
}

// Plain shell; `composeYaml` doubles every "$" so compose leaves them alone.
// Each writes NOTE through the URL, then reads it back the same way.
function client(engine: Engine): Client {
	switch (engine) {
		case "postgres":
			return {
				image: "postgres:18",
				setup: [],
				write: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE TABLE IF NOT EXISTS orders (note text); INSERT INTO orders VALUES ('$NOTE')"`,
				read: `psql "$DATABASE_URL" -tA -c "SELECT note FROM orders WHERE note = '$NOTE'"`,
			};
		case "mysql":
		case "mariadb": {
			// Neither command-line client takes a URL, so it is taken apart as
			// a person would copy its pieces. MariaDB 11's client insists on a
			// verified TLS certificate by default, which a fresh server lacks.
			const bin = engine === "mysql" ? "mysql" : "mariadb --skip-ssl";
			const connect = `${bin} -h "$host" -P "$port" -u "$user" -p"$pass" "$db"`;
			return {
				image: engine === "mysql" ? "mysql:8" : "mariadb:11",
				setup: [
					'rest="${DATABASE_URL#*://}"',
					'creds="${rest%%@*}"; where="${rest#*@}"',
					'user="${creds%%:*}"; pass="${creds#*:}"',
					'host="${where%%:*}"; port="${where#*:}"; port="${port%%/*}"; db="${where#*/}"',
				],
				write: `${connect} -e "CREATE TABLE IF NOT EXISTS orders (note varchar(200)); INSERT INTO orders VALUES ('$NOTE')"`,
				read: `${connect} -N -B -e "SELECT note FROM orders WHERE note = '$NOTE'"`,
			};
		}
		case "mongo":
			return {
				image: "mongo:8",
				setup: [],
				write: `mongosh "$DATABASE_URL" --quiet --eval 'db.orders.insertOne({ note: process.env.NOTE })'`,
				read: `mongosh "$DATABASE_URL" --quiet --eval 'print(db.orders.findOne({ note: process.env.NOTE }).note)'`,
			};
		case "redis":
			// redis-cli exits 0 on an error reply, so the write checks the reply.
			return {
				image: "redis:8",
				setup: [],
				write: `[ "$(redis-cli --no-auth-warning -u "$DATABASE_URL" SET orders:latest "$NOTE")" = "OK" ]`,
				read: `redis-cli --no-auth-warning -u "$DATABASE_URL" GET orders:latest`,
			};
		case "libsql": {
			// libSQL answers SQL over HTTP (Hrana); its URL carries basic auth.
			// A failed statement still comes back 200, with an "error" result.
			const statement = (sql: string, args: boolean) =>
				`{"type":"execute","stmt":{"sql":"${sql}"${args ? ',"args":[{"type":"text","value":"\'"$NOTE"\'"}]' : ""}}}`;
			return {
				image: "curlimages/curl:8.11.1",
				setup: [
					'q() { curl -fsS "$DATABASE_URL/v2/pipeline" -H "content-type: application/json" -d "$1"; }',
				],
				write: `q '{"requests":[${statement("CREATE TABLE IF NOT EXISTS orders (note TEXT)", false)},${statement("INSERT INTO orders VALUES (?)", true)},{"type":"close"}]}' | grep -vq '"type":"error"'`,
				read: `q '{"requests":[${statement("SELECT note FROM orders WHERE note = ?", true)},{"type":"close"}]}'`,
			};
		}
	}
}

/**
 * A compose app beside the database: "app" writes and reads back NOTE using the
 * connection URL, and leaves what it read in a volume that "web" serves.
 */
function composeYaml(engine: Engine, url: string, note: string): string {
	const { image, setup, write, read } = client(engine);
	const script = [
		...setup,
		"tries=0",
		`until ${write}; do tries=$((tries + 1)); if [ "$tries" -ge ${CLIENT_TRIES} ]; then echo "the app could not write to the database" > /result/read.txt; exec sleep 86400; fi; sleep 2; done`,
		`${read} > /result/read.tmp 2> /result/read-error.txt; mv /result/read.tmp /result/read.txt`,
		"exec sleep 86400",
	].map((line) => `        ${line.replace(/\$/g, () => "$$")}`);
	return [
		"services:",
		"  app:",
		`    image: ${image}`,
		'    user: "0:0"',
		'    entrypoint: ["sh", "-c"]',
		"    command:",
		"      - |",
		...script,
		"    environment:",
		`      DATABASE_URL: "${url}"`,
		`      NOTE: "${note}"`,
		"    volumes:",
		"      - result:/result",
		// The database is reachable by its internal host on Dokploy's network.
		"    networks:",
		"      - dokploy-network",
		"  web:",
		"    image: busybox:1.37",
		'    command: ["sh", "-c", "mkdir -p /result && exec httpd -f -p 80 -h /result"]',
		"    volumes:",
		"      - result:/result",
		"volumes:",
		"  result: {}",
		"networks:",
		"  dokploy-network:",
		"    external: true",
	].join("\n");
}

async function internalUrl(ctx: VerbContext): Promise<string> {
	const deadline = Date.now() + 20_000;
	let url = "";
	do {
		const data = await read<{ url: string }>(
			ctx,
			"html",
			`(root) => {
				const label = [...root.querySelectorAll("label")].find((el) => (el.textContent || "").trim() === "Internal Connection URL");
				return { url: label?.parentElement?.querySelector("input")?.value ?? "" };
			}`,
			{
				type: "object",
				properties: { url: { type: "string" } },
				required: ["url"],
				additionalProperties: false,
			},
			"Read the internal connection URL",
		);
		url = data?.url ?? "";
		// Wait until the URL is complete.
		if (url !== "" && !url.includes("undefined")) return url;
		await new Promise((resolve) => setTimeout(resolve, 500));
	} while (Date.now() < deadline);
	throw new Error(`no internal connection URL shown (last read "${url}")`);
}

function engineOf(ctx: VerbContext, database: string): Engine {
	const engine = ctx.state.get(`database-engine:${database}`);
	if (typeof engine !== "string")
		throw new Error(`"${database}" was not created in this scenario`);
	return engine as Engine;
}

export const verbs = {
	async create(
		ctx: VerbContext,
		body: { database: string; kind: string; environment: string },
	) {
		const engine = ENGINES[body.kind];
		if (!engine)
			throw new Error(
				`unknown database "${body.kind}" (known: ${Object.keys(ENGINES).join(", ")})`,
			);
		// The demo project opens on its default environment, which is this one.
		if (body.environment !== "production")
			throw new Error(
				`only the default "production" environment is reachable, not "${body.environment}"`,
			);
		const name = unique(body.database);
		await openProject(ctx, "Demo");
		await press(
			ctx,
			target("button", { text: "Create Service" }),
			"Open Create Service",
		);
		await press(
			ctx,
			target('[role="menuitem"]', { text: "Database" }),
			"Choose Database",
		);
		await press(ctx, `${DIALOG} label[for="${engine}"]`, `Choose ${body.kind}`);
		await fill(ctx, `${DIALOG} input[name="name"]`, name, "Name the database");
		const passwords = ["databasePassword"];
		if (engine === "mysql" || engine === "mariadb")
			passwords.push("databaseRootPassword");
		for (const field of passwords) {
			// Dokploy's own generator, as a person would use it: letters and digits.
			await press(
				ctx,
				`${DIALOG} div:has(> input[name="${field}"]) button[aria-label="Generate password"]`,
				`Generate the ${field === "databasePassword" ? "password" : "root password"}`,
			);
			await waitForValue(
				ctx,
				`${DIALOG} input[name="${field}"]`,
				(value) => value.length > 0,
				"Wait for the generated password",
			);
		}
		await press(
			ctx,
			target(`${DIALOG} button[type="submit"]`, { text: "Create" }),
			"Press Create",
		);
		const listed =
			(await find(
				ctx,
				target(`a[href*="/services/${engine}/"] *`, { text: name }),
				"Wait for the new database in the project",
				30_000,
			)) !== null;
		if (listed) {
			rememberService(ctx, body.database, name, "Demo");
			ctx.state.set(`database-engine:${body.database}`, engine);
		}
		return { created: listed, name };
	},

	/**
	 * Copies the internal connection URL off the database's page into a new
	 * compose app in the same environment, the way a developer wires one up.
	 * Returns the app's name for the deploy that follows.
	 */
	async connectApp(
		ctx: VerbContext,
		body: { database: string; environment: string; note: string },
	) {
		if (body.environment !== "production")
			throw new Error(
				`only the default "production" environment is reachable, not "${body.environment}"`,
			);
		const engine = engineOf(ctx, body.database);
		await openService(ctx, body.database);
		await openTab(ctx, "General");
		const url = await internalUrl(ctx);
		// Masks the URL (it holds the password) in everything recorded from here on.
		ctx.exportPrivate("databaseUrl", url);
		const note = `${body.note} ${Math.random().toString(36).slice(2, 8)}`;
		ctx.state.set(`note:${body.database}`, note);
		const app = `${body.database}-app`;
		const created = await createCompose(ctx, app, "Demo", "docker-compose");
		if (!created.created) return { app, prepared: false };
		const saved = await saveComposeFile(
			ctx,
			app,
			composeYaml(engine, url, note),
		);
		const domain = await addComposeDomain(
			ctx,
			app,
			`${app}.demo.test`,
			"web",
			"80",
		);
		return {
			app,
			prepared: saved.saved && saved.typedAsWritten && domain.listed,
		};
	},

	async readBack(ctx: VerbContext, body: { database: string }) {
		const engine = engineOf(ctx, body.database);
		const note = ctx.state.get(`note:${body.database}`);
		if (typeof note !== "string")
			throw new Error(`no app was connected to "${body.database}"`);
		const host = await hostFor(ctx, `${body.database}-app.demo.test`);
		// libSQL answers with Hrana JSON; the row holds the note as a text value.
		const found = (text: string) =>
			engine === "libsql"
				? text.includes(`[[{"type":"text","value":"${note}"}]]`)
				: text === note;
		const started = Date.now();
		let last = "";
		do {
			const reply = await throughTraefik(
				ctx,
				host,
				"/read.txt",
				"Open what the app read back",
			);
			last = reply?.text ?? "";
			if (reply && reply.status === 200 && found(last))
				return { readBack: true, seen: last.slice(0, 200) };
			// A file the app wrote is final; only a missing one is worth waiting for.
			if (reply?.status === 200) break;
			await new Promise((resolve) => setTimeout(resolve, REREAD_MS));
		} while (Date.now() - started < READ_BACK_MS);
		return { readBack: false, seen: last.slice(0, 200) };
	},
};

export const verbsMeta = {
	create: { title: "Create a database" },
	connectApp: { title: "Point a new app at the database" },
	readBack: { title: "Read what the app stored and read back" },
};
