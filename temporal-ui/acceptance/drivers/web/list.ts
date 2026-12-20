import type { VerbContext } from "@sageox/attest";

import { click, read, settle, waitForPath } from "./ui.js";

// The workflows list (/namespaces/<ns>/workflows): its heading count, the
// count per status above the table, and the rows. Every read waits for the
// page's own requests to the Web UI's API to have reached the browser first.

const ROWS = '[data-testid="workflows-summary-configurable-table-row"]';

/** The status words the UI shows, as a step writes them: "timed out", "continued as new". */
const STATUSES = ["running", "completed", "failed", "timed out", "canceled", "terminated", "continued as new"] as const;

interface ListView {
  [key: string]: string | string[];
  /** The heading's count, as shown: "14". */
  total: string;
  /** Each status badge, lowercased: "running 3". */
  badges: string[];
  /** The rows as "workflow-id status", in the order shown. */
  rows: string[];
}

function readList(ctx: VerbContext, label: string): Promise<ListView> {
  return read<ListView>(
    ctx,
    `(root) => {
      const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
      const badges = [...root.querySelectorAll('[data-testid^="workflow-status-"]')].map((b) => text(b).toLowerCase());
      const rows = [...root.querySelectorAll(${JSON.stringify(ROWS)})].map((row) => {
        const id = text(row.querySelector('a[href*="/workflows/"]'));
        const status = text(row.querySelector('[data-testid="execution-status"]')).toLowerCase();
        return id + " " + status;
      });
      return { total: text(root.querySelector('[data-testid="workflow-count"]')), badges, rows };
    }`,
    {
      type: "object",
      properties: {
        total: { type: "string" },
        badges: { type: "array", items: { type: "string" } },
        rows: { type: "array", items: { type: "string" } },
      },
      required: ["total", "badges", "rows"],
      additionalProperties: false,
    },
    label,
    '[data-testid="workflow-count"], [data-testid^="workflow-status-"]',
  );
}

/** "3 running" → the count a badge shows for `status`, "0" when it shows none. */
function countOf(badges: string[], status: string): string {
  const badge = badges.find((b) => b.replace(/^[\d,]+ /, "") === status);
  return badge ? badge.split(" ")[0]!.replace(/,/g, "") : "0";
}

/** The data-testid suffix of each status's count badge: "timed out" → "TimedOut". */
const BADGE: Record<string, string> = {
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  "timed out": "TimedOut",
  canceled: "Canceled",
  terminated: "Terminated",
  "continued as new": "ContinuedAsNew",
};

/** "order-1003, order-1004" → the IDs as a set, in no particular order. */
function idSet(ids: string): string[] {
  return ids.split(",").map((id) => id.trim()).filter(Boolean).sort();
}

export const verbs = {
  /** Narrows the list to one status by clicking that status's count above the table, as the UI invites. */
  async showOnly(ctx: VerbContext, body: { status: string }) {
    const status = body.status.toLowerCase();
    const badge = BADGE[status];
    if (!badge) throw new Error(`"${body.status}" is not a status the list counts`);
    await click(ctx, `[data-testid="workflow-status-${badge}"]`, `Click the ${status} count`);
    // The filter lives in the address, so a narrowed list can be shared or reloaded.
    const narrowed = await waitForPath(ctx, `/namespaces/[^/]+/workflows\\?.*ExecutionStatus.*`, "Wait for the list to narrow");
    return { status, narrowed: narrowed.satisfied };
  },

  /**
   * The workflow IDs the table lists, once settled. When they are exactly
   * `expected` (in any order) they come back spelled as `expected`, so a
   * check can compare with the step's own words; otherwise sorted, to show
   * what was listed instead.
   */
  async listed(ctx: VerbContext, body: { expected: string }) {
    const { value, settled } = await settle(ctx, () => readList(ctx, "Read the workflows listed"));
    const ids = [...new Set(value.rows.map((row) => row.split(" ")[0]!))].sort();
    const same = JSON.stringify(ids) === JSON.stringify(idSet(body.expected));
    return { settled, listed: same ? body.expected : ids.join(", ") || "nothing", rows: String(value.rows.length) };
  },

  /** The heading count and the count of each status, once the list has every answer it asked for. */
  async counts(ctx: VerbContext, body: { status?: string }) {
    const { value, settled } = await settle(ctx, () => readList(ctx, "Read the workflow counts"));
    const status = (body.status ?? "").toLowerCase().replace(/ workflows?$/, "");
    if (status && !(STATUSES as readonly string[]).includes(status))
      throw new Error(`"${body.status}" is not a status the list counts`);
    return { settled, total: value.total, count: status ? countOf(value.badges, status) : "", badges: value.badges.join(", ") };
  },
};

export const verbsMeta = {
  showOnly: { title: "Show only one status" },
  listed: { title: "Read the workflows listed" },
  counts: { title: "Read the workflow counts" },
};
