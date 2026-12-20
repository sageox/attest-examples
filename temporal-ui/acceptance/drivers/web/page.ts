import type { VerbContext } from "@sageox/attest";

import { byText, click, control, goto, namespace, origin, read, ready, settle, sleep, waitForPath } from "./ui.js";

// Getting to one workflow's page the way a person does, and what that page
// says of it: its ID, its status. Shared by every area that ends on a
// workflow's page; the details of each tab live in their own modules.

const HEADING = '[data-testid="workflow-id-heading"]';
// The page re-reads a running workflow every 10 s, and the server applies a
// batch or a signal's effects a moment after it accepts them. A person looking
// for a status waits that long; neither check waits longer.
const STATUS_PATIENCE_MS = 25_000;
const STATUS = '[data-testid="execution-status"]';

export interface WorkflowHeader {
  [key: string]: string;
  /** The workflow ID in the page's heading. */
  id: string;
  /** The status badge under it, lowercased: "running", "timed out". */
  status: string;
  path: string;
}

/** The workflow page's heading and status, as shown. */
export function readHeader(ctx: VerbContext, label: string): Promise<WorkflowHeader> {
  return read<WorkflowHeader>(
    ctx,
    `(root) => {
      const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
      // The heading also holds a visually hidden "Click to copy content".
      const heading = root.querySelector(${JSON.stringify(HEADING)});
      const id = heading ? text(heading).replace(/ ?Click to copy content$/, "") : "";
      // The page's own status badge sits beside the heading, not in a table.
      const badge = [...root.querySelectorAll(${JSON.stringify(STATUS)})].find((el) => !el.closest("table"));
      return { id, status: text(badge).toLowerCase(), path: location.pathname };
    }`,
    {
      type: "object",
      properties: { id: { type: "string" }, status: { type: "string" }, path: { type: "string" } },
      required: ["id", "status", "path"],
      additionalProperties: false,
    },
    label,
    `${HEADING}, ${STATUS}`,
  );
}

export const verbs = {
  /**
   * Opens a workflow from the namespace's list by clicking its ID, as a
   * person does. Starts from the list, so the step works wherever the
   * scenario left the browser.
   */
  async openWorkflow(ctx: VerbContext, body: { id: string }) {
    await goto(ctx, `${origin(ctx)}/namespaces/${namespace(ctx)}/workflows`, "Open the workflows list");
    await ready(ctx, '[data-testid="workflows-summary-configurable-table-row"]', "Wait for the list's rows");
    const link = await byText(ctx, '[data-testid="workflows-summary-configurable-table-row"] a', body.id, `the link to ${body.id}`);
    await click(ctx, link, `Open ${body.id}`);
    const landed = await waitForPath(ctx, `/namespaces/[^/]+/workflows/${encodeURIComponent(body.id)}/[^/]+(/.*)?$`, "Wait for the workflow's page");
    await ready(ctx, HEADING, "Wait for the workflow's heading");
    const header = await readHeader(ctx, "Read the workflow's heading");
    return { opened: landed.satisfied, id: header.id, status: header.status };
  },

  /**
   * The workflow page's ID and status, once every answer the page asked for
   * has arrived. Given the status a person is waiting for, keeps looking for
   * up to STATUS_PATIENCE_MS before answering with what the page shows.
   */
  async header(ctx: VerbContext, body: { status?: string } = {}) {
    const deadline = Date.now() + STATUS_PATIENCE_MS;
    for (;;) {
      const { value, settled } = await settle(ctx, () => readHeader(ctx, "Read the workflow's status"));
      if (!body.status || (settled && value.status === body.status) || Date.now() >= deadline) return { ...value, settled };
      await sleep(1_000);
    }
  },

  /**
   * What Temporal itself holds for a workflow, read through the fixture, not
   * the UI: the check that what the screen said actually happened.
   */
  async recorded(ctx: VerbContext, body: { id: string; status?: string }) {
    const deadline = Date.now() + STATUS_PATIENCE_MS;
    for (;;) {
      const record = await control<{
        status: string;
        reason: string;
        runId: string;
        payments: { charges: number; refunds: number };
        updates: string[];
      }>(ctx, "GET", "/__attest/workflow", null, {
        namespace: namespace(ctx),
        id: body.id,
      });
      const status = record.status.toLowerCase();
      if (!body.status || status === body.status || Date.now() >= deadline) {
        return {
          status,
          reason: record.reason,
          runId: record.runId,
          charges: String(record.payments.charges),
          refunds: String(record.payments.refunds),
          updates: record.updates.join(", "),
        };
      }
      await sleep(1_000);
    }
  },
};

export const verbsMeta = {
  openWorkflow: { title: "Open a workflow from the list" },
  header: { title: "Read the workflow's status" },
  recorded: { title: "Ask Temporal what it holds" },
};
