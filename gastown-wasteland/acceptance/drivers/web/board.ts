import type { VerbContext } from "@sageox/attest";

import {
  click,
  exchanges,
  fill,
  hold,
  lastExchange,
  press,
  read,
  settle,
  sleep,
  waitFor,
  waitForPath,
  waitUntilHeld,
} from "./ui.js";

// The Wanted Board (BrowseList): its status filter, search, the J/K/Enter
// keys, and what it shows. Every list request goes to /api/wanted; the gate
// sees each one, which is how a step knows the screen reflects every answer.

const WANTED = "/api/wanted";
const STATUS = 'select[aria-label="Filter by status"]';
const SEARCH = 'input[aria-label="Search items"]';
const ROWS = 'table[aria-label="Wanted items"] tbody tr';

interface Board {
  [key: string]: string | number;
  /** The titles listed, in order, joined by ", "; "nothing" when none. */
  jobs: string;
  count: number;
  selected: string;
  statusFilter: string;
  search: string;
  /** What the board says when it lists nothing; "" when it lists jobs. */
  message: string;
}

function readBoard(ctx: VerbContext, label: string): Promise<Board> {
  return read<Board>(
    ctx,
    `(root) => {
      const rows = [...root.querySelectorAll(${JSON.stringify(ROWS)})];
      const title = (row) => (row.querySelector("a")?.innerText || "").trim();
      const titles = rows.map(title);
      const selected = rows.find((row) => row.getAttribute("aria-selected") === "true");
      const empty = [...root.querySelectorAll("h3")].find((h) => h.nextElementSibling?.localName === "p");
      return {
        jobs: titles.length ? titles.join(", ") : "nothing",
        count: titles.length,
        selected: selected ? title(selected) : "no job",
        statusFilter: root.querySelector(${JSON.stringify(STATUS)})?.value || "all statuses",
        search: root.querySelector(${JSON.stringify(SEARCH)})?.value ?? "",
        message: empty ? (empty.innerText + " " + empty.nextElementSibling.innerText).replace(/\\s+/g, " ").trim() : "",
      };
    }`,
    {
      type: "object",
      properties: {
        jobs: { type: "string" },
        count: { type: "number" },
        selected: { type: "string" },
        statusFilter: { type: "string" },
        search: { type: "string" },
        message: { type: "string" },
      },
      required: ["jobs", "count", "selected", "statusFilter", "search", "message"],
      additionalProperties: false,
    },
    label,
    `${ROWS}, ${STATUS}, ${SEARCH}`,
  );
}

/** What the board tells the user, in a word a check can compare. */
function says(board: Board): string {
  if (board.count > 0) return "lists jobs";
  if (board.message.includes("Post the first item")) return "invites the first post";
  if (/match|search/i.test(board.message)) return "says no job matches the search";
  return board.message ? `says "${board.message}"` : "says nothing";
}

/** The board once every answer it asked for has arrived and been on screen for a second. */
async function settledBoard(ctx: VerbContext, label: string) {
  const { value, settled } = await settle(ctx, WANTED, () => readBoard(ctx, label));
  return { ...value, says: says(value), settled };
}

/**
 * Picks a status the way a keyboard user does on a native select: open it,
 * type the option's first letters, press Enter. The select must then show
 * that status, or the step fails rather than going on with the wrong filter.
 */
async function chooseStatus(ctx: VerbContext, status: string): Promise<void> {
  await click(ctx, STATUS, "Open the status filter");
  for (const letter of status.replace(/[^a-z]/g, "").slice(0, 2)) await press(ctx, letter, `Type "${letter}"`);
  await press(ctx, "Enter", "Choose it");
  const shown = await read<{ value: string }>(
    ctx,
    `(root) => ({ value: root.querySelector(${JSON.stringify(STATUS)})?.value ?? "" })`,
    { type: "object", properties: { value: { type: "string" } }, required: ["value"], additionalProperties: false },
    "Read the status filter",
  );
  if (shown.value !== status) throw new Error(`the status filter shows "${shown.value || "all statuses"}", not "${status}"`);
}

export const verbs = {
  /** Filters the board by status. With `held`, the board's request for it gets its answer only on a later release. */
  async filterStatus(ctx: VerbContext, body: { status: string; held: boolean }) {
    if (body.held) await hold(ctx, WANTED, { status: body.status });
    await chooseStatus(ctx, body.status);
    if (body.held) {
      const held = await waitUntilHeld(ctx, WANTED);
      return { status: body.status, held: true, request: `${held.path}?${new URLSearchParams(held.query)}` };
    }
    return { status: body.status, held: false, request: "" };
  },

  async search(ctx: VerbContext, body: { term: string }) {
    await fill(ctx, SEARCH, body.term, body.term ? `Type "${body.term}" in the search` : "Clear the search");
    return { search: body.term };
  },

  /** What the board shows, once every answer it asked for is on screen. */
  async listing(ctx: VerbContext) {
    return settledBoard(ctx, "Read the board");
  },

  /** Presses J until `title` is the selected row; fails if it never is. */
  async selectWithJ(ctx: VerbContext, body: { title: string }) {
    const { count } = await readBoard(ctx, "Count the jobs on the board");
    for (let presses = 1; presses <= count; presses++) {
      await press(ctx, "j", `Press J (${presses})`);
      const board = await readBoard(ctx, "Read which job is selected");
      if (board.selected === body.title) return { selected: board.selected, presses };
    }
    throw new Error(`"${body.title}" was never selected after ${count} presses of J`);
  },

  /**
   * Waits, without touching the page or its clock, for the board's own
   * background refresh (BrowseList polls every 30 s) to reach the browser,
   * then for the screen to settle. The tab must be visible: the board skips
   * the refresh in a hidden one.
   */
  async waitForRefresh(ctx: VerbContext) {
    const since = await lastExchange(ctx, WANTED);
    const started = Date.now();
    const deadline = started + 45_000;
    let refresh = null;
    while (Date.now() < deadline && !refresh) {
      const { exchanges: seen } = await exchanges(ctx, WANTED, since);
      refresh = seen.find((e) => e.consumedAt !== null) ?? null;
      if (!refresh) await sleep(1_000);
    }
    const page = await read<{ visibility: string }>(
      ctx,
      "() => ({ visibility: document.visibilityState })",
      { type: "object", properties: { visibility: { type: "string" } }, required: ["visibility"], additionalProperties: false },
      "Read whether the tab is visible",
    );
    if (!refresh) return { refreshed: false, visibility: page.visibility, waitedSeconds: 45, settled: false };
    const board = await settledBoard(ctx, "Read the board after its refresh");
    return {
      refreshed: true,
      visibility: page.visibility,
      waitedSeconds: Math.round((Date.now() - started) / 1000),
      settled: board.settled,
    };
  },

  async pressEnter(ctx: VerbContext) {
    await press(ctx, "Enter", "Press Enter");
    return { pressed: true };
  },

  /** Which page the browser shows: a job's page by its title, or "the board". */
  async page(ctx: VerbContext, body: { expected: string }) {
    // Give a navigation the time to happen; a board that ignores Enter stays put.
    const opened = await waitForPath(ctx, `/wanted/[^/]+$`, "Wait for a job's page", 5_000);
    // A job's page shows its title once its data has arrived.
    if (opened.satisfied) await waitFor(ctx, { selector: "h2 ~ button, h2:only-child" }, "Wait for the job's title");
    const here = await read<{ path: string; heading: string }>(
      ctx,
      `() => ({ path: location.pathname, heading: (document.querySelector("h2")?.innerText || "").trim() })`,
      {
        type: "object",
        properties: { path: { type: "string" }, heading: { type: "string" } },
        required: ["path", "heading"],
        additionalProperties: false,
      },
      "Read which page is open",
      "h2",
    );
    const page = here.path === "/" ? "the board" : here.path.startsWith("/wanted/") ? here.heading : here.path;
    return { page, path: here.path };
  },
};

export const verbsMeta = {
  filterStatus: { title: "Filter the board by status" },
  search: { title: "Search the board" },
  listing: { title: "Read the board" },
  selectWithJ: { title: "Select a job with J" },
  waitForRefresh: { title: "Wait for the board's own refresh" },
  pressEnter: { title: "Press Enter" },
  page: { title: "Read which page is open" },
};
