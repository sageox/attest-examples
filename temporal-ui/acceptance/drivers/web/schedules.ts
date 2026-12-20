import type { VerbContext } from "@sageox/attest";

import { byText, click, control, exchanges, fill, namespace, read, ready, settle, sleep, waitFor } from "./ui.js";

// A schedule's page: opening it from the Schedules list, Trigger and Pause,
// and what the page then shows. The page never polls the schedule: it reloads
// it only after an action (a trigger a second later), on Refresh, or on a
// reload, and each reload rebuilds the page, so every read here re-queries.

const STATUS = 'main [data-testid="schedule-status"]';
const PRIMARY = "#schedule-actions-primary-button";
const MENU = "#schedule-actions-menu-button";
const TRIGGER_DIALOG = "dialog#trigger-schedule-modal[open]";
const PAUSE_DIALOG = "dialog#pause-schedule-modal[open]";
const CONFIRM = '[data-testid="confirm-modal-button"]';
// A run started a moment ago may still read Running; the schedule's own
// runs (the nightly report) finish within a second or two.
const RUNS_PATIENCE_MS = 15_000;

/** The Web UI API's answer to the schedule write sent since `since`, as "200", or "not sent". */
async function patched(ctx: VerbContext, id: string, since: number): Promise<string> {
  const { exchanges: seen } = await exchanges(ctx, since);
  const path = `/schedules/${encodeURIComponent(id)}/patch`;
  const write = seen.filter((e) => e.method === "POST" && e.path.split("?")[0]!.endsWith(path)).at(-1);
  if (!write) return "not sent";
  return write.status === null ? "unanswered" : String(write.status);
}

async function mark(ctx: VerbContext): Promise<number> {
  const { exchanges: seen } = await exchanges(ctx);
  return Math.max(0, ...seen.map((e) => e.id));
}

/** The schedule's ID, from the page's address. */
async function openId(ctx: VerbContext): Promise<string> {
  const { id } = await read<{ id: string }>(
    ctx,
    `() => ({ id: decodeURIComponent(/\\/schedules\\/([^/?]+)/.exec(location.pathname)?.[1] ?? "") })`,
    { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false },
    "Read which schedule is open",
  );
  if (!id) throw new Error("no schedule is open");
  return id;
}

type RunsView = {
  recentTab: string;
  selected: boolean;
  rows: { status: string; id: string; linked: boolean }[];
};

function readRuns(ctx: VerbContext): Promise<RunsView> {
  return read<RunsView>(
    ctx,
    `(root) => {
      const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
      const tab = [...root.querySelectorAll('main [role="tab"]')].find((t) => /Recent Run/.test(text(t)));
      const selected = tab?.getAttribute("aria-selected") === "true";
      const panel = root.querySelector('main [role="tabpanel"]:not([hidden])');
      const rows = selected
        ? [...(panel?.querySelectorAll("ul > li") ?? [])].map((li) => ({
            status: text(li.querySelector('[data-testid="execution-status"]')),
            id: text(li.querySelector("a")) || "",
            linked: !!li.querySelector("a"),
          }))
        : [];
      return { recentTab: text(tab), selected, rows };
    }`,
    {
      type: "object",
      properties: {
        recentTab: { type: "string" },
        selected: { type: "boolean" },
        rows: {
          type: "array",
          items: {
            type: "object",
            properties: { status: { type: "string" }, id: { type: "string" }, linked: { type: "boolean" } },
            required: ["status", "id", "linked"],
            additionalProperties: false,
          },
        },
      },
      required: ["recentTab", "selected", "rows"],
      additionalProperties: false,
    },
    "Read the schedule's Recent Runs",
  );
}

export const verbs = {
  /** Goes to Schedules from the side navigation and opens the schedule `id` from the list, as a person does. */
  async openSchedule(ctx: VerbContext, body: { id: string }) {
    // The nav item wraps its link with a tooltip that repeats the label, so match the link itself.
    await click(ctx, await byText(ctx, '[data-testid="schedules-button"] a', "Schedules", "the Schedules link"), "Open Schedules");
    await click(ctx, await byText(ctx, "main a", body.id, `the schedule ${body.id}`), `Open ${body.id}`);
    const opened = await waitFor(ctx, { selector: STATUS }, "Wait for the schedule's page", 20_000);
    return { id: body.id, opened };
  },

  /**
   * Schedule Actions, Trigger, confirm with the overlap policy the dialog
   * starts on (the schedule's own). Reports that policy and the API's answer.
   */
  async trigger(ctx: VerbContext) {
    const id = await openId(ctx);
    await ready(ctx, STATUS, "Wait for the schedule to load");
    const since = await mark(ctx);
    await click(ctx, MENU, "Open Schedule Actions");
    await click(ctx, await byText(ctx, '[data-testid="trigger-schedule"]', "Trigger", "the Trigger entry"), "Choose Trigger");
    await ready(ctx, TRIGGER_DIALOG, "Wait for the Trigger Immediately dialog");
    const { policy } = await read<{ policy: string }>(
      ctx,
      `(root) => ({ policy: [...root.querySelectorAll(${JSON.stringify(`${TRIGGER_DIALOG} input[name="overlap-policy"]`)})].find((r) => r.checked)?.id.replace("overlap-policy-", "") ?? "" })`,
      { type: "object", properties: { policy: { type: "string" } }, required: ["policy"], additionalProperties: false },
      "Read the overlap policy the dialog offers",
    );
    await click(ctx, `${TRIGGER_DIALOG} ${CONFIRM}`, "Confirm Trigger");
    const answered = await waitAnswer(ctx, id, since);
    return { id, policy, answered };
  },

  /** Pause, type the note into the dialog, confirm. */
  async pause(ctx: VerbContext, body: { note: string }) {
    const id = await openId(ctx);
    await ready(ctx, STATUS, "Wait for the schedule to load");
    const since = await mark(ctx);
    await click(ctx, await byText(ctx, PRIMARY, "Pause", "the Pause button"), "Click Pause");
    await ready(ctx, PAUSE_DIALOG, "Wait for the Pause Schedule dialog");
    await fill(ctx, `${PAUSE_DIALOG} #pause-reason`, body.note, "Type the note");
    await click(ctx, `${PAUSE_DIALOG} ${CONFIRM}`, "Confirm Pause");
    const answered = await waitAnswer(ctx, id, since);
    return { id, answered };
  },

  /**
   * The schedule's Recent Runs, once each has finished. Waits for the page's
   * own reload after a trigger; when a run still shows Running, clicks
   * Refresh, as a person does, since the page will not reload by itself.
   */
  async recentRuns(ctx: VerbContext) {
    const deadline = Date.now() + RUNS_PATIENCE_MS;
    let view = await readRuns(ctx);
    let refreshed = 0;
    while (Date.now() < deadline) {
      if (view.recentTab.startsWith("0 ")) {
        // The trigger's own reload, a second after the API answered, has not
        // happened yet; when it does the page opens on Recent Runs by itself.
      } else if (view.recentTab && !view.selected) {
        // By id, not text: the tab's label carries the run count, which a reload changes.
        await click(ctx, 'main [role="tab"][id$="-button-recent"]', "Show Recent Runs");
      } else if (view.rows.length > 0 && view.rows.every((row) => row.status && row.status !== "Running")) {
        break;
      } else if (view.rows.length > 0) {
        await click(ctx, await byText(ctx, "main button", "Refresh", "the Refresh button"), "Refresh the schedule");
        refreshed += 1;
      }
      await sleep(1_000);
      view = await readRuns(ctx);
    }
    const first = view.rows[0];
    return {
      count: String(view.rows.length),
      status: first?.status ?? "",
      run: first?.id ?? "",
      linked: first?.linked ?? false,
      refreshed: String(refreshed),
    };
  },

  /** The schedule's status badge and the note under Advanced Settings. */
  async scheduleState(ctx: VerbContext) {
    const { value, settled } = await settle(ctx, () =>
      read<{ status: string; note: string }>(
        ctx,
        `(root) => {
          const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
          const label = [...root.querySelectorAll("main dt")].find((dt) => text(dt) === "Notes");
          return { status: text(root.querySelector(${JSON.stringify(STATUS)})), note: text(label?.nextElementSibling) };
        }`,
        {
          type: "object",
          properties: { status: { type: "string" }, note: { type: "string" } },
          required: ["status", "note"],
          additionalProperties: false,
        },
        "Read the schedule's status and note",
        STATUS,
      ),
    );
    return { settled, status: value.status.toLowerCase(), note: value.note };
  },

  /** What Temporal itself holds for the schedule, through the fixture: the check behind a check made on screen. */
  async scheduleRecord(ctx: VerbContext, body: { id: string }) {
    const record = await control<{ paused: boolean; note: string; runs: { workflowId: string; status: string }[] }>(
      ctx,
      "GET",
      "/__attest/schedule",
      null,
      { namespace: namespace(ctx), id: body.id },
    );
    return {
      paused: String(record.paused),
      note: record.note,
      runs: String(record.runs.length),
      status: (record.runs[0]?.status ?? "").toLowerCase(),
    };
  },
};

/** The write's answer, polled briefly: the page sends it only once the dialog's confirm is handled. */
async function waitAnswer(ctx: VerbContext, id: string, since: number): Promise<string> {
  const deadline = Date.now() + 8_000;
  let answer = await patched(ctx, id, since);
  while ((answer === "not sent" || answer === "unanswered") && Date.now() < deadline) {
    await sleep(250);
    answer = await patched(ctx, id, since);
  }
  return answer;
}

export const verbsMeta = {
  openSchedule: { title: "Open a schedule from the Schedules list" },
  trigger: { title: "Trigger the schedule now" },
  pause: { title: "Pause the schedule with a note" },
  recentRuns: { title: "Read the schedule's Recent Runs" },
  scheduleState: { title: "Read the schedule's status and note" },
  scheduleRecord: { title: "Ask Temporal what it holds for the schedule" },
};
