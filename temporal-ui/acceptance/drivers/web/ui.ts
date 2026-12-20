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

// Shared helpers. Temporal's Web UI is SvelteKit; most controls carry a
// data-testid, and the rest are found by role, label or the text a person
// reads. Finding is a read; every click, key and keystroke is real browser
// input, so a disabled or covered control refuses it as it would refuse a person.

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

// --- The fixture's control routes (fixture/gate.mjs) -----------------------

export interface Exchange extends JsonObject {
  id: number;
  method: string;
  path: string;
  status: number | null;
  receivedAt: number;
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
      // Seeding an order stuck on a bug waits about a minute for Temporal to
      // flag it (fixture/store.mjs); everything else answers in seconds.
      timeoutMs: 180_000,
      followRedirects: false,
      expectRedirects: null,
    },
  };
  const outcome = await ctx.dispatch(action);
  if (!outcome.raw.ok) throw new Error(`fixture ${method} ${path} answered ${outcome.raw.status}: ${outcome.raw.body.slice(0, 300)}`);
  return outcome.raw.json as T;
}

/** The namespace this scenario's Given created; every later step works in it. */
export function namespace(ctx: VerbContext): string {
  const value = ctx.state.get("namespace");
  if (typeof value !== "string") throw new Error("no namespace yet: a Given must seed one first");
  return value;
}

/** The Web UI's API path prefix for this scenario's namespace, which the gate logs. */
function apiPrefix(ctx: VerbContext): string {
  return `/api/v1/namespaces/${namespace(ctx)}`;
}

export function exchanges(ctx: VerbContext, since = 0) {
  return control<{ now: number; exchanges: Exchange[] }>(ctx, "GET", "/__attest/exchanges", null, {
    prefix: apiPrefix(ctx),
    since: String(since),
  });
}

function isLongPoll(exchange: Exchange): boolean {
  return /[?&]waitNewEvent=true(&|$)/.test(exchange.path);
}

/**
 * Waits until every answer the page asked the Web UI's API for, in this
 * scenario's namespace, has reached the browser, the last one at least
 * `quietMs` ago, and `read` gives the same result twice in a row. Only then
 * is the screen what the page made of those answers. Returns that result.
 */
export async function settle<T>(
  ctx: VerbContext,
  read: () => Promise<T>,
  { quietMs = 1_000, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
): Promise<{ value: T; settled: boolean }> {
  const deadline = Date.now() + timeoutMs;
  let previous: string | null = null;
  let value = await read();
  while (Date.now() < deadline) {
    const { now, exchanges: seen } = await exchanges(ctx);
    // A running workflow's page keeps one history request open at all times
    // (waitNewEvent=true): the server answers it only when a new event lands.
    // It is never "unanswered work", so it must not hold the screen unsettled.
    const inFlight = seen.some((e) => e.consumedAt === null && !isLongPoll(e));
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

/**
 * Waits until `selector` is visible, after a navigation or a dialog opening.
 * No `hydrated` check: that probe looks for React props, and the Svelte UI
 * renders its controls client-side with their handlers already bound.
 */
export async function ready(ctx: VerbContext, selector: string, label: string, timeoutMs = 30_000): Promise<void> {
  if (!(await waitFor(ctx, { selector }, label, timeoutMs)))
    throw new Error(`${label}: ${selector} never appeared`);
}

/** The text of every visible element matching `css`, whitespace collapsed. */
export async function texts(ctx: VerbContext, css: string, label: string): Promise<string[]> {
  const out = await read<{ texts: string[] }>(
    ctx,
    `(root) => ({ texts: [...root.querySelectorAll(${JSON.stringify(css)})]
        .filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; })
        .map((el) => (el.textContent || "").replace(/\\s+/g, " ").trim()) })`,
    { type: "object", properties: { texts: { type: "array", items: { type: "string" } } }, required: ["texts"], additionalProperties: false },
    label,
  );
  return out.texts;
}

export async function here(ctx: VerbContext): Promise<{ path: string; query: string }> {
  return read<{ path: string; query: string }>(
    ctx,
    "() => ({ path: location.pathname, query: new URLSearchParams(location.search).get('query') ?? '' })",
    {
      type: "object",
      properties: { path: { type: "string" }, query: { type: "string" } },
      required: ["path", "query"],
      additionalProperties: false,
    },
    "Read the current address",
  );
}

export const verbs = {
  /** Loads the current address again, as the browser's reload button or a later visit would. */
  async reload(ctx: VerbContext) {
    const at = await read<{ href: string }>(
      ctx,
      "() => ({ href: location.href })",
      { type: "object", properties: { href: { type: "string" } }, required: ["href"], additionalProperties: false },
      "Read the current address",
    );
    await goto(ctx, at.href, "Reload the page");
    return { reloaded: true, path: new URL(at.href).pathname };
  },
};

export const verbsMeta = {
  reload: { title: "Reload the page" },
};
