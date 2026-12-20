import type { JsonObject, VerbContext } from "@sageox/attest";

import { control, namespace, origin, goto, waitFor } from "./ui.js";

// The fixture Givens. Every scenario starts in a new namespace of its own
// (fixture/gate.mjs), holding only the workflows it names, run for real by the
// store's worker. Scenarios never share data, so they can run side by side.

/** One entry the fixture's seeder understands (fixture/store.mjs). */
interface Seed extends JsonObject {
  kind: "order" | "report" | "batch" | "schedule";
  id: string;
}

/**
 * "A day of orders": one workflow in every state the Web UI shows, plus a
 * report that continued as new twice and a batch with two child orders.
 * Thirteen runs in all; README.md has the table.
 */
const DAY_OF_ORDERS: Seed[] = [
  { kind: "order", id: "order-1001", outcome: "ships" },
  { kind: "order", id: "order-1002", outcome: "declined" },
  { kind: "order", id: "order-1003", outcome: "awaits-approval" },
  { kind: "order", id: "order-1004", outcome: "gateway-down" },
  { kind: "order", id: "order-1005", outcome: "times-out" },
  { kind: "order", id: "order-1006", outcome: "awaits-approval", then: "cancel" },
  { kind: "order", id: "order-1007", outcome: "awaits-approval", then: "terminate", reason: "Duplicate of order-1001" },
  { kind: "report", id: "report-nightly", days: 2 },
  { kind: "batch", id: "batch-77", orders: ["order-2001", "order-2002"] },
];

/**
 * "A quiet day": one order shipped and one healthy order waiting for its
 * approval. The company a problem order keeps, so a view that claims to find
 * the problem has something healthy, and still running, to leave out.
 */
const QUIET_DAY: Seed[] = [
  { kind: "order", id: "order-1001", outcome: "ships" },
  { kind: "order", id: "order-1003", outcome: "awaits-approval" },
];

/**
 * "A backlog of approvals": three healthy orders waiting for a manager, two
 * from one import run (the `order-11` prefix) and one from another. A batch
 * narrowed to the prefix has two workflows to act on and one to leave alone.
 */
const BACKLOG: Seed[] = [
  { kind: "order", id: "order-1101", outcome: "awaits-approval" },
  { kind: "order", id: "order-1102", outcome: "awaits-approval" },
  { kind: "order", id: "order-1201", outcome: "awaits-approval" },
];

/**
 * "A nightly report schedule": a quiet day, plus a schedule that starts the
 * nightly report once a day at an hour far from now, so the only runs a
 * scenario sees are the ones a person starts.
 */
const NIGHTLY_SCHEDULE: Seed[] = [...QUIET_DAY, { kind: "schedule", id: "nightly-report" }];

/** Named datasets a step can ask for. */
const DATASETS: Record<string, Seed[]> = {
  "a day of orders": DAY_OF_ORDERS,
  "a quiet day": QUIET_DAY,
  "a backlog of approvals": BACKLOG,
  "a nightly report schedule": NIGHTLY_SCHEDULE,
};

interface Seeded extends JsonObject {
  namespace: string;
  total: number;
  counts: Record<string, number>;
}

export const verbs = {
  /**
   * A fresh namespace holding `dataset`, plus the single order `order` with
   * `outcome` when given. Returns once Temporal lists every run in its final
   * state.
   */
  async prepare(ctx: VerbContext, body: { dataset?: string; order?: string; outcome?: string }) {
    const health = await control<{ temporal: string; ui: string }>(ctx, "GET", "/__attest/health");
    const workflows: Seed[] = [];
    if (body.dataset) {
      const named = DATASETS[body.dataset];
      if (!named) throw new Error(`no dataset "${body.dataset}"; known: ${Object.keys(DATASETS).join(", ")}`);
      workflows.push(...named);
    }
    if (body.order && body.outcome) workflows.push({ kind: "order", id: body.order, outcome: body.outcome });
    if (workflows.length === 0) throw new Error("prepare needs a dataset, an order and its outcome, or both");
    const { namespace: created } = await control<{ namespace: string }>(ctx, "POST", "/__attest/namespace", {
      label: "store",
    });
    ctx.state.set("namespace", created);
    const seeded = await control<Seeded>(ctx, "POST", "/__attest/seed", { namespace: created, workflows });
    return {
      namespace: created,
      total: String(seeded.total),
      server: health.temporal,
      ui: health.ui,
    };
  },

  /**
   * Deploys the shipping-label fix to this scenario's worker, as the team
   * would ship it: workflows already failed stay failed, and a label made
   * after this succeeds.
   */
  async deployFix(ctx: VerbContext) {
    return await control<{ deployed: boolean }>(ctx, "POST", "/__attest/fix", { namespace: namespace(ctx) });
  },

  /**
   * Opens the namespace's workflows list, as a bookmark would, and waits until
   * it shows its rows. Reloads up to twice if it does not: on a browser's first visit,
   * Chromium in the session VM sometimes gets ERR_CONNECTION_REFUSED for one to
   * three of the dozen script chunks it fetches at once, and the page stays
   * blank. The refusals are in the runs' network logs and never reproduced from
   * the host, so they sit in the VM's network path, not in the Web UI. A person
   * facing a blank page reloads it; this is the Given, not a check.
   */
  async openWorkflows(ctx: VerbContext) {
    const url = `${origin(ctx)}/namespaces/${namespace(ctx)}/workflows`;
    // Selector only: Attest's `hydrated` probe looks for React props, and
    // the Web UI is Svelte, which renders its controls with handlers bound.
    const rows = { selector: '[data-testid="workflows-summary-configurable-table-row"]' };
    await goto(ctx, url, "Open the workflows list");
    let opened = await waitFor(ctx, rows, "Wait for the list to show its workflows", 20_000);
    // Two reloads: across a 25-scenario run, one reload has also lost a chunk
    // (run_mxvnnm58). Three refused loads in a row would be a real outage.
    let reloads = 0;
    while (!opened && reloads < 2) {
      reloads += 1;
      await goto(ctx, url, "Reload the list, which stayed blank");
      opened = await waitFor(ctx, rows, "Wait for the reloaded list to show its workflows", 30_000);
    }
    return { opened, reloads: String(reloads), namespace: namespace(ctx) };
  },
};

export const verbsMeta = {
  prepare: { title: "Start from a fresh namespace" },
  deployFix: { title: "Deploy the shipping-label fix" },
  openWorkflows: { title: "Open the workflows list" },
};
