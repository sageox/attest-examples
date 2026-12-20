import type { VerbContext } from "@sageox/attest";

import { readHeader } from "./page.js";
import { click, control, fill, goto, namespace, origin, read, ready, settle, sleep, waitFor, waitForPath } from "./ui.js";

// What one workflow's page says about it beyond its status: why it failed,
// what it keeps retrying, which children it started, the runs it continued
// into, and when it started in the time zone a person picks. Every read waits
// for the page's own API answers first (`settle`).

const ROWS = '[data-testid="workflows-summary-configurable-table-row"]';
const HEADING = '[data-testid="workflow-id-heading"]';
const DETAILS = 'dl[aria-label="workflow details"]';
const TREE_NODE = 'main [role="button"][aria-label^="Workflow "]';
const ZONE_BUTTON = '[data-testid="timezones-menu-button"]';
const ZONE_ITEM = '#timezones-menu [role="menuitem"]';
const POLL_MS = 250;

/** In-page helpers every read below shares: collapsed text, and "is it on screen". */
const IN_PAGE = `
  const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
  const visible = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
`;

/**
 * An exact CSS path to the element `finder` picks, for controls a selector
 * alone cannot single out: the bottom row of three with the same ID, the one
 * zone left after a search. `finder` is in-page source `(root) => Element | null`.
 */
async function locate(ctx: VerbContext, finder: string, label: string, timeoutMs = 15_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  do {
    const found = await read<{ path: string | null }>(
      ctx,
      `(root) => {
        ${IN_PAGE}
        const el = (${finder})(root);
        if (!el) return { path: null };
        const parts = [];
        for (let at = el; at && at.parentElement; at = at.parentElement)
          parts.unshift(at.localName + ":nth-child(" + ([...at.parentElement.children].indexOf(at) + 1) + ")");
        return { path: "html > " + parts.join(" > ") };
      }`,
      { type: "object", properties: { path: { anyOf: [{ type: "string" }, { type: "null" }] } }, required: ["path"], additionalProperties: false },
      `Find: ${label}`,
    );
    if (found.path) return found.path;
    await sleep(POLL_MS);
  } while (Date.now() < deadline);
  throw new Error(`${label}: not on the page within ${timeoutMs} ms`);
}

/** Clicks one of the workflow page's tabs, unless it is already showing, and waits for its address. */
async function openTab(ctx: VerbContext, tab: string, route: string, name: string): Promise<void> {
  const at = await read<{ path: string }>(
    ctx,
    "() => ({ path: location.pathname })",
    { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
    "Read the current address",
  );
  if (at.path.endsWith(`/${route}`)) return;
  await click(ctx, `[data-testid="${tab}"]`, `Open the ${name} tab`);
  const landed = await waitForPath(ctx, `/namespaces/[^/]+/workflows/[^/]+/[^/]+/${route}(\\?.*)?$`, `Wait for the ${name} tab`);
  if (!landed.satisfied) throw new Error(`the ${name} tab did not open (at ${landed.url})`);
}

/** The heading's workflow ID: the page every read below is about. */
async function pageWorkflow(ctx: VerbContext): Promise<string> {
  await ready(ctx, HEADING, "Wait for the workflow's heading");
  return (await readHeader(ctx, "Read the workflow's heading")).id;
}

/** "a, b" → the IDs as a sorted set, so a list can be compared in any order. */
function idSet(ids: string): string[] {
  return ids.split(",").map((id) => id.trim()).filter(Boolean).sort();
}

// --- Time zones --------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "Dec 20, 2026, 4:52:55.32 PM GMT+9" → that wall-clock time as if it were UTC,
 * in ms, ignoring the zone label: the clock a person reads, not the instant.
 */
function wallClock(shown: string): number | null {
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})(?:\.\d+)?(?: (AM|PM))?/.exec(shown);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1]!);
  if (month < 0) return null;
  // 12-hour clock by default; the menu can switch to 24-hour, which has no AM/PM.
  const shownHour = Number(m[4]);
  const hour = m[7] ? (shownHour % 12) + (m[7] === "PM" ? 12 : 0) : shownHour;
  return Date.UTC(Number(m[3]), month, Number(m[2]), hour, Number(m[5]), Number(m[6]));
}

/** The header's "Start" time, as shown (its hover tooltip repeats it, so it is left out). */
function readStart(ctx: VerbContext, label: string) {
  return read<{ id: string; started: string }>(
    ctx,
    `(root) => {
      ${IN_PAGE}
      const heading = root.querySelector(${JSON.stringify(HEADING)});
      const id = text(heading).replace(/ ?Click to copy content$/, "");
      const dt = [...root.querySelectorAll(${JSON.stringify(`${DETAILS} dt`)})].find((d) => text(d) === "Start");
      const dd = dt?.nextElementSibling?.cloneNode(true);
      dd?.querySelectorAll('[role="tooltip"]').forEach((tip) => tip.remove());
      return { id, started: text(dd) };
    }`,
    {
      type: "object",
      properties: { id: { type: "string" }, started: { type: "string" } },
      required: ["id", "started"],
      additionalProperties: false,
    },
    label,
    DETAILS,
  );
}

/** Picks `zone` in the time zone menu: UTC and Local by name, any other zone by searching for it. */
async function chooseZone(ctx: VerbContext, zone: string): Promise<{ chosen: boolean; zone: string; shown: string }> {
  await click(ctx, ZONE_BUTTON, "Open the time zone menu");
  await ready(ctx, "#timezone-search", "Wait for the time zone menu", 15_000);
  const named: Record<string, string> = { utc: "timezones-UTC", local: "timezones-local" };
  let item: string;
  if (named[zone.toLowerCase()]) {
    item = `[data-testid="${named[zone.toLowerCase()]}"]`;
  } else {
    await fill(ctx, "#timezone-search", zone, `Search the time zones for ${zone}`);
    // Only one zone may be left: a search that matches two is not a choice.
    item = await locate(
      ctx,
      `(root) => { const left = [...root.querySelectorAll(${JSON.stringify(ZONE_ITEM)})].filter(visible); return left.length === 1 ? left[0] : null; }`,
      `the one time zone matching "${zone}"`,
    );
  }
  const picked = await read<{ text: string }>(
    ctx,
    `(root) => { ${IN_PAGE} return { text: text(root.querySelector(${JSON.stringify(item)})) }; }`,
    { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
    "Read the time zone to choose",
  );
  await click(ctx, item, `Choose ${picked.text}`);
  // The menu button then names the zone: "UTC", or the short name a zone's
  // entry gives in parentheses ("Japan Standard Time (GMT+9)" → "GMT+9").
  const deadline = Date.now() + 5_000;
  let shown = "";
  do {
    shown = (
      await read<{ shown: string }>(
        ctx,
        `(root) => { ${IN_PAGE} return { shown: text(root.querySelector(${JSON.stringify(ZONE_BUTTON)})) }; }`,
        { type: "object", properties: { shown: { type: "string" } }, required: ["shown"], additionalProperties: false },
        "Read the time zone shown",
      )
    ).shown;
    if (shown && (shown === picked.text || picked.text.includes(`(${shown})`))) return { chosen: true, zone: picked.text, shown };
    await sleep(POLL_MS);
  } while (Date.now() < deadline);
  return { chosen: false, zone: picked.text, shown };
}

export const verbs = {
  /**
   * Why the workflow failed, as its page shows it: the failure's message in
   * the Result half of the Input and Result block above the history.
   */
  async failure(ctx: VerbContext) {
    await waitFor(ctx, { selector: '[data-testid="input-and-result"] code' }, "Wait for the Input and Result block");
    const { value, settled } = await settle(ctx, () =>
      read<{ message: string; result: string }>(
        ctx,
        `(root) => {
          ${IN_PAGE}
          const block = root.querySelector('[data-testid="input-and-result"]');
          const heading = block && [...block.querySelectorAll("h5")].find((h) => text(h) === "Result");
          const code = heading?.parentElement?.querySelector("code");
          const result = code && visible(code) ? (code.textContent || "").trim() : "";
          // A failed run's Result is the failure event, shown as JSON.
          let message = "";
          try { message = String(JSON.parse(result)?.failure?.message ?? ""); } catch {}
          return { message, result: result.slice(0, 300) };
        }`,
        {
          type: "object",
          properties: { message: { type: "string" }, result: { type: "string" } },
          required: ["message", "result"],
          additionalProperties: false,
        },
        "Read the workflow's result",
        '[data-testid="input-and-result"]',
      ),
    );
    // The raw result only when no message was found: it carries the stack trace.
    return { settled, message: value.message, ...(value.message ? {} : { result: value.result }) };
  },

  /**
   * One activity on the Pending Activities tab: whether it is listed, the
   * attempt it is on, and its last failure's message. Given `atLeast`, says
   * whether the attempt shown is at least that. Temporal's own count, read
   * after the screen, backs it: the page refreshes every 10 s, so it may only
   * trail Temporal, never lead it.
   */
  async pendingActivity(ctx: VerbContext, body: { activity: string; atLeast?: string }) {
    const workflow = await pageWorkflow(ctx);
    await openTab(ctx, "pending-activities-tab", "pending-activities", "Pending Activities");
    await waitFor(ctx, { selector: "main h4" }, "Wait for a pending activity");
    const { value, settled } = await settle(ctx, () =>
      read<{ cards: { activity: string; attempt: string; failure: string }[] }>(
        ctx,
        `(root) => {
          ${IN_PAGE}
          const cards = [];
          for (const h of root.querySelectorAll("main h4")) {
            // A card: the nearest box around the activity's name that holds its "Attempt".
            let card = h.parentElement;
            const label = (box) => [...box.querySelectorAll("p")].find((p) => text(p) === "Attempt");
            while (card && card.localName !== "main" && !label(card)) card = card.parentElement;
            if (!card || card.localName === "main") continue;
            // "11 / Unlimited" → "11"
            const attempt = (text(label(card).nextElementSibling).match(/\\d+/) || [""])[0];
            const box = card.querySelector('[role="textbox"][aria-label="Last Failure"]');
            const raw = (box?.textContent || "").trim();
            let failure = raw;
            try { failure = String(JSON.parse(raw)?.message ?? raw); } catch {}
            cards.push({ activity: text(h), attempt, failure });
          }
          return { cards };
        }`,
        {
          type: "object",
          properties: {
            cards: {
              type: "array",
              items: {
                type: "object",
                properties: { activity: { type: "string" }, attempt: { type: "string" }, failure: { type: "string" } },
                required: ["activity", "attempt", "failure"],
                additionalProperties: false,
              },
            },
          },
          required: ["cards"],
          additionalProperties: false,
        },
        "Read the pending activities",
        "main h4",
      ),
    );
    const card = value.cards.find((c) => c.activity === body.activity);
    const attempts = card?.attempt ?? "";
    const record = await control<{ pendingActivities: { type: string; attempt: number }[] }>(ctx, "GET", "/__attest/workflow", null, {
      namespace: namespace(ctx),
      id: workflow,
    });
    const recorded = record.pendingActivities.find((a) => a.type === body.activity)?.attempt ?? 0;
    return {
      settled,
      listed: card !== undefined,
      shown: value.cards.map((c) => c.activity).join(", ") || "nothing",
      attempts,
      atLeast: body.atLeast === undefined ? true : attempts !== "" && Number(attempts) >= Number(body.atLeast),
      lastFailure: card?.failure ?? "",
      recordedAttempts: String(recorded),
      agrees: attempts !== "" && Number(attempts) <= recorded,
    };
  },

  /**
   * The workflow's family tree on the Relationships tab: the workflows drawn
   * below it (the ones it started) and their status. When the children are
   * exactly `expected` (in any order) they come back spelled as `expected`.
   */
  async children(ctx: VerbContext, body: { expected?: string; child?: string } = {}) {
    const workflow = await pageWorkflow(ctx);
    await openTab(ctx, "relationships-tab", "relationships", "Relationships");
    await waitFor(ctx, { selector: TREE_NODE }, "Wait for the family tree");
    const { value, settled } = await settle(ctx, () =>
      read<{ nodes: { id: string; status: string; top: number; bottom: number }[] }>(
        ctx,
        `(root) => ({ nodes: [...root.querySelectorAll(${JSON.stringify(TREE_NODE)})].map((node) => {
          // Each node is named for a person reading it aloud: "Workflow order-2001: Completed".
          const m = /^Workflow (.+): ([^:]+)$/.exec(node.getAttribute("aria-label") || "");
          const box = node.getBoundingClientRect();
          return { id: m ? m[1] : "", status: m ? m[2].toLowerCase() : "", top: Math.round(box.top), bottom: Math.round(box.bottom) };
        }) })`,
        {
          type: "object",
          properties: {
            nodes: {
              type: "array",
              items: {
                type: "object",
                properties: { id: { type: "string" }, status: { type: "string" }, top: { type: "number" }, bottom: { type: "number" } },
                required: ["id", "status", "top", "bottom"],
                additionalProperties: false,
              },
            },
          },
          required: ["nodes"],
          additionalProperties: false,
        },
        "Read the family tree",
        TREE_NODE,
      ),
    );
    const own = value.nodes.find((n) => n.id === workflow);
    const below = own ? value.nodes.filter((n) => n !== own && n.top >= own.bottom) : [];
    const ids = below.map((n) => n.id).sort();
    const same = body.expected !== undefined && JSON.stringify(ids) === JSON.stringify(idSet(body.expected));
    const child = body.child ? below.find((n) => n.id === body.child) : undefined;
    return {
      settled,
      workflow,
      inTree: own !== undefined,
      children: same ? body.expected! : ids.join(", ") || "nothing",
      childStatus: child?.status ?? (body.child ? "not shown" : ""),
    };
  },

  /**
   * Opens the earliest run of a workflow that continued as new: the list
   * shows one row per run, newest first, so the first run is the bottom row
   * with that ID. On its page, run navigation offers no previous run.
   */
  async openFirstRun(ctx: VerbContext, body: { id: string }) {
    await goto(ctx, `${origin(ctx)}/namespaces/${namespace(ctx)}/workflows`, "Open the workflows list");
    await ready(ctx, ROWS, "Wait for the list's rows");
    const { value } = await settle(ctx, () =>
      read<{ hrefs: string[] }>(
        ctx,
        `(root) => {
          ${IN_PAGE}
          const links = [...root.querySelectorAll(${JSON.stringify(`${ROWS} a`)})].filter((a) => text(a) === ${JSON.stringify(body.id)});
          return { hrefs: links.map((a) => a.getAttribute("href") || "") };
        }`,
        { type: "object", properties: { hrefs: { type: "array", items: { type: "string" } } }, required: ["hrefs"], additionalProperties: false },
        `Read the runs of ${body.id}`,
      ),
    );
    const href = value.hrefs.at(-1);
    if (!href) throw new Error(`the list shows no run of ${body.id}`);
    const link = await locate(
      ctx,
      `(root) => [...root.querySelectorAll(${JSON.stringify(`${ROWS} a`)})].find((a) => a.getAttribute("href") === ${JSON.stringify(href)} && text(a) === ${JSON.stringify(body.id)}) ?? null`,
      `the bottom row's link to ${body.id}`,
    );
    await click(ctx, link, `Open the earliest run of ${body.id}`);
    const runId = href.split("/")[5] ?? "";
    const landed = await waitForPath(ctx, `/namespaces/[^/]+/workflows/${encodeURIComponent(body.id)}/${runId}(/.*)?$`, "Wait for the run's page");
    await ready(ctx, HEADING, "Wait for the workflow's heading");
    await waitFor(ctx, { selector: '[data-testid="run-timeline-heading"]' }, "Wait for the run navigation");
    const nav = await settle(ctx, () =>
      read<{ id: string; previous: boolean; next: boolean }>(
        ctx,
        `(root) => {
          ${IN_PAGE}
          return {
            id: text(root.querySelector(${JSON.stringify(HEADING)})).replace(/ ?Click to copy content$/, ""),
            previous: root.querySelector('[data-testid="run-navigation-previous"]') !== null,
            next: root.querySelector('[data-testid="run-navigation-next"]') !== null,
          };
        }`,
        {
          type: "object",
          properties: { id: { type: "string" }, previous: { type: "boolean" }, next: { type: "boolean" } },
          required: ["id", "previous", "next"],
          additionalProperties: false,
        },
        "Read the run navigation",
        '[data-testid="run-timeline-heading"]',
      ),
    );
    return {
      opened: landed.satisfied,
      id: nav.value.id,
      runs: String(value.hrefs.length),
      first: nav.settled && !nav.value.previous && nav.value.next,
      runId,
    };
  },

  /**
   * From an earlier run, follows the header's "Latest Execution" link, as a
   * person does. Temporal's own latest run, read through the fixture, backs
   * where the link led.
   */
  async followLatest(ctx: VerbContext) {
    const workflow = await pageWorkflow(ctx);
    const link = await read<{ href: string }>(
      ctx,
      `(root) => {
        ${IN_PAGE}
        const dt = [...root.querySelectorAll(${JSON.stringify(`${DETAILS} dt`)})].find((d) => text(d) === "Latest Execution");
        return { href: dt?.nextElementSibling?.querySelector("a")?.getAttribute("href") ?? "" };
      }`,
      { type: "object", properties: { href: { type: "string" } }, required: ["href"], additionalProperties: false },
      "Find the Latest Execution link",
      DETAILS,
    );
    if (!link.href) throw new Error(`${workflow}'s page shows no Latest Execution link: it may already be the latest run`);
    await click(ctx, `${DETAILS} a[href=${JSON.stringify(link.href)}]`, "Follow the Latest Execution link");
    const runId = link.href.split("/")[5] ?? "";
    const landed = await waitForPath(ctx, `/namespaces/[^/]+/workflows/${encodeURIComponent(workflow)}/${runId}(/.*)?$`, "Wait for the latest run's page");
    await ready(ctx, HEADING, "Wait for the workflow's heading");
    const record = await control<{ runId: string }>(ctx, "GET", "/__attest/workflow", null, { namespace: namespace(ctx), id: workflow });
    return { followed: landed.satisfied, runId, latest: runId !== "" && runId === record.runId };
  },

  /** Picks a time zone in the menu at the top of every page: "UTC", "Local", or a place to search for ("Tokyo"). */
  async showTimesIn(ctx: VerbContext, body: { zone: string }) {
    return chooseZone(ctx, body.zone);
  },

  /** Reads when the workflow on screen started, in the zone shown, and remembers it for a later comparison. */
  async noteStart(ctx: VerbContext, body: { id: string }) {
    await ready(ctx, HEADING, "Wait for the workflow's heading");
    const { value, settled } = await settle(ctx, () => readStart(ctx, "Read when the workflow started"));
    if (value.id !== body.id) throw new Error(`the page is ${value.id || "no workflow"}'s, not ${body.id}'s`);
    ctx.state.set(`started:${body.id}`, value.started);
    return { settled, id: value.id, started: value.started, readable: wallClock(value.started) !== null };
  },

  /**
   * How many hours the clock now shows past the start noted earlier, as
   * "9". Afterwards puts the time zone back to UTC, so later scenarios in
   * this browser read times as they expect; the comparison is made first.
   */
  async startedLater(ctx: VerbContext, body: { id: string }) {
    const noted = ctx.state.get(`started:${body.id}`);
    if (typeof noted !== "string") throw new Error(`no start noted for ${body.id}: a step must note it first`);
    const { value, settled } = await settle(ctx, () => readStart(ctx, "Read when the workflow started"));
    const before = wallClock(noted);
    const after = wallClock(value.started);
    const hours = before === null || after === null ? "unreadable" : String(Math.round(((after - before) / 3_600_000) * 100) / 100);
    let restored = "no";
    try {
      const back = await chooseZone(ctx, "UTC");
      if (back.chosen) restored = back.shown;
    } catch (error) {
      restored = `no: ${(error as Error).message}`;
    }
    return { settled, id: value.id, before: noted, after: value.started, hoursLater: hours, restored };
  },
};

export const verbsMeta = {
  failure: { title: "Read why the workflow failed" },
  pendingActivity: { title: "Read a pending activity" },
  children: { title: "Read the workflow's children" },
  openFirstRun: { title: "Open a workflow's first run" },
  followLatest: { title: "Follow it to its latest run" },
  showTimesIn: { title: "Show times in a time zone" },
  noteStart: { title: "Note when the workflow started" },
  startedLater: { title: "Compare its start with the one noted" },
};
