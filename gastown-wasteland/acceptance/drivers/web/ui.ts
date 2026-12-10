import type {
  JsonObject,
  RestCallAction,
  VerbContext,
  WebClickAction,
  WebFillAction,
  WebGotoAction,
  WebInspectAction,
  WebPressAction,
  WebWaitForAction,
  WebWaitForURLAction,
} from "@sageox/attest";

// Shared helpers. Wasteland's UI is plain React DOM with hashed CSS-module
// class names, so targets are found by role, label, placeholder or the text a
// person reads. Finding is a read; every click, key and keystroke is real
// browser input, so a disabled or covered control refuses it as it would
// refuse a person.

const DEFAULT_TIMEOUT_MS = 15_000;
const POLL_MS = 250;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function origin(ctx: VerbContext): string {
  const base = ctx.session.baseUrl;
  if (!base) throw new Error("no session baseUrl: run `npm run up` before attest exec");
  return base.replace(/\/$/, "");
}

/** The fixture's id for a job, from its title: "Fix the flaky test" is w-fix-the-flaky-test. */
export function jobId(title: string): string {
  return `w-${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;
}

// --- The fixture's control routes (fixture/gate.mjs) -----------------------

export interface Exchange extends JsonObject {
  id: number;
  method: string;
  path: string;
  query: Record<string, string>;
  status: number | null;
  hold: string | null;
  receivedAt: number;
  heldAt: number | null;
  releasedAt: number | null;
  consumedAt: number | null;
}

export async function control<T>(
  ctx: VerbContext,
  method: "GET" | "POST",
  path: string,
  body: JsonObject | null = null,
  query: Record<string, string> = {},
): Promise<T> {
  const action: RestCallAction = {
    executor: "rest-api",
    kind: "call",
    payload: {
      method,
      path,
      headers: {},
      query,
      bodyKind: body === null ? "none" : "json",
      body,
      timeoutMs: 90_000,
      followRedirects: false,
      expectRedirects: null,
    },
  };
  const outcome = await ctx.dispatch(action);
  if (!outcome.raw.ok) throw new Error(`fixture ${method} ${path} answered ${outcome.raw.status}: ${outcome.raw.body.slice(0, 300)}`);
  return outcome.raw.json as T;
}

export function exchanges(ctx: VerbContext, path: string, since = 0) {
  return control<{ now: number; exchanges: Exchange[] }>(ctx, "GET", "/__attest/exchanges", null, {
    path,
    since: String(since),
  });
}

/** The id of the newest exchange the gate has seen on `path`, so a later wait can ask for newer ones. */
export async function lastExchange(ctx: VerbContext, path: string): Promise<number> {
  const { exchanges: seen } = await exchanges(ctx, path);
  return seen.at(-1)?.id ?? 0;
}

/** Arms a hold: the next request matching it gets its real answer, which the gate keeps until a release. */
export async function hold(ctx: VerbContext, path: string, query: Record<string, string>): Promise<string> {
  const { hold: id } = await control<{ hold: string }>(ctx, "POST", "/__attest/hold", { method: "GET", path, query });
  ctx.state.set(`hold:${path}`, id);
  return id;
}

/** Waits until the armed hold on `path` has caught its request and holds the answer. */
export async function waitUntilHeld(ctx: VerbContext, path: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Exchange> {
  const id = ctx.state.get(`hold:${path}`);
  const deadline = Date.now() + timeoutMs;
  do {
    const { exchanges: seen } = await exchanges(ctx, path);
    const held = seen.find((e) => e.hold === id && e.heldAt !== null);
    if (held) return held;
    await sleep(POLL_MS);
  } while (Date.now() < deadline);
  throw new Error(`no request to ${path} was held within ${timeoutMs} ms: the page never asked`);
}

/** Lets the held answer go; resolves once the gate has handed it to the browser. */
export async function release(ctx: VerbContext, path: string): Promise<Exchange> {
  const id = ctx.state.get(`hold:${path}`);
  if (typeof id !== "string") throw new Error(`nothing is held on ${path}`);
  const out = await control<{ released: boolean; exchange: Exchange }>(ctx, "POST", "/__attest/release", { hold: id });
  if (!out.released) throw new Error(`the held answer on ${path} was not taken by the browser within 10 s`);
  return out.exchange;
}

/**
 * Waits until every answer the page asked for on `path` has reached the
 * browser (held ones aside), the last one at least `quietMs` ago, and `read`
 * gives the same result twice in a row. Only then is the screen what the
 * page made of those answers. Returns that result.
 */
export async function settle<T>(
  ctx: VerbContext,
  path: string,
  read: () => Promise<T>,
  { quietMs = 1_000, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
): Promise<{ value: T; settled: boolean }> {
  const deadline = Date.now() + timeoutMs;
  let previous: string | null = null;
  let value = await read();
  while (Date.now() < deadline) {
    const { now, exchanges: seen } = await exchanges(ctx, path);
    const inFlight = seen.some((e) => e.consumedAt === null && e.heldAt === null);
    const lastConsumed = Math.max(0, ...seen.map((e) => e.consumedAt ?? 0));
    if (!inFlight && now - lastConsumed >= quietMs) {
      value = await read();
      const current = JSON.stringify(value);
      if (current === previous) return { value, settled: true };
      previous = current;
    }
    await sleep(POLL_MS * 2);
  }
  return { value, settled: false };
}

// --- The browser -----------------------------------------------------------

export async function goto(ctx: VerbContext, url: string, label: string): Promise<void> {
  const action: WebGotoAction = { executor: "web", kind: "goto", payload: { path: url, timeoutMs: null, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed") throw new Error(`${label}: navigation did not complete`);
}

export async function waitFor(
  ctx: VerbContext,
  condition: { selector?: string; textContains?: string; hydrated?: string; gone?: string },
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

/** Waits for the page's path (and query) to match `pattern`, a regex source after the origin. */
export async function waitForPath(
  ctx: VerbContext,
  pattern: string,
  label: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<{ satisfied: boolean; url: string }> {
  const escaped = origin(ctx).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const action: WebWaitForURLAction = {
    executor: "web",
    kind: "waitForURL",
    payload: { url: null, pattern: { source: `^${escaped}${pattern}`, flags: "" }, timeoutMs, label },
  };
  const outcome = await ctx.dispatch(action);
  return { satisfied: outcome.raw.satisfied === true, url: outcome.raw.url };
}

export async function read<T extends JsonObject>(
  ctx: VerbContext,
  project: string,
  schema: JsonObject,
  label: string,
  highlight?: string,
): Promise<T> {
  const action: WebInspectAction = {
    executor: "web",
    kind: "inspect",
    payload: { selector: "html", project, schema, timeoutMs: null, label, ...(highlight ? { highlight } : {}) },
  };
  const outcome = await ctx.dispatch(action);
  const data = outcome.raw.data as T | null;
  if (data === null) throw new Error(`${label}: the page could not be read`);
  return data;
}

export async function click(ctx: VerbContext, selector: string, label: string): Promise<void> {
  const action: WebClickAction = { executor: "web", kind: "click", payload: { selector, timeoutMs: null, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed" || !outcome.raw.clicked) throw new Error(`${label}: the click was not taken`);
}

export async function fill(ctx: VerbContext, selector: string, value: string, label: string): Promise<void> {
  const action: WebFillAction = { executor: "web", kind: "fill", payload: { selector, value, timeoutMs: null, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed" || !outcome.raw.filled) throw new Error(`${label}: the field did not take the value`);
}

export async function press(ctx: VerbContext, key: string, label: string): Promise<void> {
  const action: WebPressAction = { executor: "web", kind: "press", payload: { key, timeoutMs: null, label } };
  const outcome = await ctx.dispatch(action);
  if (outcome.status !== "completed" || !outcome.raw.pressed) throw new Error(`${label}: the key press was not taken`);
}

/**
 * An exact CSS path to the one visible element matching `css` whose text is
 * `text`, so a click can name the control a person reads ("Edit",
 * "Update") and still hit exactly one element.
 */
export async function byText(
  ctx: VerbContext,
  css: string,
  text: string,
  label: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  let last = { path: null as string | null, matched: 0 };
  do {
    last = await read<{ path: string | null; matched: number }>(
      ctx,
      `(root) => {
        const visible = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
        // textContent, not innerText: CSS may show "Edit" as "EDIT".
        const text = (el) => (el.textContent || "").replace(/\\s+/g, " ").trim();
        const found = [...root.querySelectorAll(${JSON.stringify(css)})].filter((el) => visible(el) && text(el) === ${JSON.stringify(text)});
        if (found.length !== 1) return { path: null, matched: found.length };
        const parts = [];
        for (let el = found[0]; el && el.parentElement; el = el.parentElement)
          parts.unshift(el.localName + ":nth-child(" + ([...el.parentElement.children].indexOf(el) + 1) + ")");
        return { path: "html > " + parts.join(" > "), matched: 1 };
      }`,
      {
        type: "object",
        properties: { path: { anyOf: [{ type: "string" }, { type: "null" }] }, matched: { type: "number" } },
        required: ["path", "matched"],
        additionalProperties: false,
      },
      `Find: ${label}`,
    );
    if (last.path) return last.path;
    await sleep(POLL_MS);
  } while (Date.now() < deadline);
  throw new Error(`${label}: no single visible ${css} reading "${text}" within ${timeoutMs} ms (${last.matched} matched)`);
}

/** Opens a page of the app and waits until React has bound `ready`. */
export async function openApp(ctx: VerbContext, path: string, ready: string, label: string): Promise<void> {
  await goto(ctx, `${origin(ctx)}${path}`, label);
  if (!(await waitFor(ctx, { hydrated: ready }, `${label}: wait for the page to come alive`, 30_000)))
    throw new Error(`${label}: the page loaded but never came alive`);
}

export const verbs = {
  /** Loads the current address again, as the browser's reload button would. */
  async reload(ctx: VerbContext) {
    const here = await read<{ href: string }>(
      ctx,
      "() => ({ href: location.href })",
      { type: "object", properties: { href: { type: "string" } }, required: ["href"], additionalProperties: false },
      "Read the current address",
    );
    await goto(ctx, here.href, "Reload the page");
    return { reloaded: true, path: new URL(here.href).pathname };
  },
};

export const verbsMeta = {
  reload: { title: "Reload the page" },
};
