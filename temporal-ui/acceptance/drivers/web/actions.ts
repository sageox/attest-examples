import type { VerbContext } from "@sageox/attest";

import { readHeader } from "./page.js";
import { byText, click, control, exchanges, fill, goto, namespace, origin, press, read, ready, settle, sleep, waitFor, waitForPath } from "./ui.js";

// Acting on workflows: Terminate, Request Cancellation, Reset, Send a Signal
// and Send an Update from a workflow's page, the list's batch Terminate, and the Start
// Workflow form. Each verb does
// what a person does, then says what the page answered and what the Web UI
// asked Temporal for, so a refused write names its cause.

/** The workflow page draws its actions twice, once per screen size; byText picks the one shown. */
const MORE_ACTIONS = 'button[aria-controls="workflow-actions"]';
const CONFIRM = '[data-testid="confirm-modal-button"]';
// Each dialog is drawn twice as well; only the one a person opened is [open].
const TERMINATE_DIALOG = 'dialog[data-testid="terminate-confirmation-modal"][open]';
const SIGNAL_DIALOG = 'dialog[data-testid="signal-confirmation-modal"][open]';
const CANCEL_DIALOG = 'dialog[data-testid="cancel-confirmation-modal"][open]';
const UPDATE_DIALOG = 'dialog[data-testid="update-confirmation-modal"][open]';
// The Web UI's toasts carry no stable id unless the caller names one; an
// Update's success toast doesn't, so it is found by its text.
const UPDATE_ACCEPTED = "Update successful";
const RESET_DIALOG = 'dialog[data-testid="reset-confirmation-modal"][open]';
const RESET_ALERT = '[data-testid="workflow-reset-alert"]';
// The page's primary action: Request Cancellation while running, Reset once
// closed. Neither carries a test id; the More Actions menu holds the rest.
const PRIMARY_ACTION = "main button";
const BATCH_DIALOG = 'dialog[data-testid="batch-terminate-confirmation"][open]';
const ROWS = '[data-testid="workflows-summary-configurable-table-row"]';
// The Start form's JSON input is a CodeMirror editor (contenteditable), not a field.
const START_INPUT = 'main [contenteditable="true"][aria-label="Data"]';
const START_BUTTON = '[data-testid="start-workflow-button"]';
const START_HEADING = 'h1[data-testid="start-workflow"]';
const STARTED_LINK = "Workflow started successfully";
// Toasts last 3 to 5 s; a confirmation that has not shown within this long is not coming.
const TOAST_PATIENCE_MS = 8_000;

/** Opens the workflow page's More Actions menu and picks `item`, as a person does. */
async function pickAction(ctx: VerbContext, testId: string, item: string): Promise<void> {
  // The menu's entries depend on what the page has learned (its status, the
  // worker's signal names), so act only once every answer has arrived.
  await settle(ctx, () => readHeader(ctx, "Read the workflow's status"));
  await click(ctx, await byText(ctx, MORE_ACTIONS, "More Actions", "the More Actions button"), "Open More Actions");
  await click(ctx, await byText(ctx, `[data-testid="${testId}"]`, item, `the ${item} entry`), `Choose ${item}`);
}

/**
 * The status the Web UI's API gave the write the page sent, as "200", or
 * "not sent" when the page never asked: the difference between a refused
 * action and a click that did nothing.
 */
async function answerTo(ctx: VerbContext, path: RegExp, since: number): Promise<string> {
  const { exchanges: seen } = await exchanges(ctx, since);
  const write = seen.filter((e) => e.method === "POST" && path.test(e.path.split("?")[0]!)).at(-1);
  if (!write) return "not sent";
  return write.status === null ? "unanswered" : String(write.status);
}

/** The newest request the gate has logged so far, so a later answerTo looks only at what this verb caused. */
async function mark(ctx: VerbContext): Promise<number> {
  const { exchanges: seen } = await exchanges(ctx);
  return Math.max(0, ...seen.map((e) => e.id));
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The Start Workflow form's JSON input, as the editor shows it. */
async function readStartInput(ctx: VerbContext): Promise<string> {
  const { text } = await read<{ text: string }>(
    ctx,
    `(root) => ({ text: [...(root.querySelector(${JSON.stringify(START_INPUT)})?.children ?? [])].map((line) => line.textContent).join("\\n") })`,
    { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
    "Read the input",
    START_INPUT,
  );
  return text;
}

/** One-line JSON, so the editor's indented text compares equal to a step's one-line value. */
function compact(json: string): string {
  try {
    return JSON.stringify(JSON.parse(json));
  } catch {
    return json;
  }
}

/**
 * Turns the editor's `from` into `to` the way a person edits a copied value:
 * caret to the end of the part that differs, Backspace over it, type the
 * new text. Attest types only a-z, 0-9 and space, and its fill refuses a
 * contenteditable editor, so a change that needs any other character is
 * refused here rather than faked.
 */
async function editInput(ctx: VerbContext, from: string, to: string): Promise<void> {
  // The editor shows JSON indented by two spaces; compare in that shape.
  const target = JSON.stringify(JSON.parse(to), null, 2);
  if (from === target) return;
  let head = 0;
  while (head < from.length && head < target.length && from[head] === target[head]) head++;
  let tail = 0;
  while (tail < from.length - head && tail < target.length - head && from.at(-1 - tail) === target.at(-1 - tail)) tail++;
  const removed = from.slice(head, from.length - tail);
  const typed = target.slice(head, target.length - tail);
  if (/\n/.test(removed) || !/^[a-z0-9 ]*$/.test(typed))
    throw new Error(`the input needs "${removed}" changed to "${typed}", more than an in-place edit of letters and digits`);
  const end = from.length - tail;
  const lines = from.split("\n");
  const line = from.slice(0, end).split("\n").length - 1;
  const column = end - (from.lastIndexOf("\n", end - 1) + 1);
  const keys = [
    // ArrowUp past the first line lands at the document's start in CodeMirror.
    ...Array<string>(lines.length).fill("ArrowUp"),
    "Home",
    ...Array<string>(line).fill("ArrowDown"),
    "End",
    ...Array<string>(lines[line]!.length - column).fill("ArrowLeft"),
    ...Array<string>(removed.length).fill("Backspace"),
    ...typed.split(""),
  ];
  await click(ctx, START_INPUT, "Click into the input");
  for (const key of keys) await press(ctx, key, `Press ${key === " " ? "Space" : key}`);
}

/** Clicks Start Workflow once and reads the page's answer: a confirmation, an error alert, or nothing. */
async function submitStart(ctx: VerbContext, id: string, since: number) {
  await click(ctx, START_BUTTON, "Click Start Workflow");
  const deadline = Date.now() + TOAST_PATIENCE_MS;
  let answer = { started: false, alert: "" };
  for (;;) {
    answer = await read<{ started: boolean; alert: string }>(
      ctx,
      `(root) => {
        const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
        const started = [...root.querySelectorAll("a")].some((a) => text(a) === ${JSON.stringify(STARTED_LINK)});
        const alert = [...root.querySelectorAll('main [role="alert"]')].map(text).find(Boolean) || "";
        return { started, alert };
      }`,
      {
        type: "object",
        properties: { started: { type: "boolean" }, alert: { type: "string" } },
        required: ["started", "alert"],
        additionalProperties: false,
      },
      "Read the form's answer",
    );
    if (answer.started || answer.alert || Date.now() >= deadline) break;
    await sleep(250);
  }
  return {
    outcome: answer.started ? "started" : answer.alert ? "refused" : "no answer",
    alert: answer.alert,
    answered: await answerTo(ctx, new RegExp(`/workflows/${escapeRegex(id)}$`), since),
  };
}

export const verbs = {
  /** Terminates the open workflow from its page, giving `reason`, and waits for the page to confirm it. */
  async terminate(ctx: VerbContext, body: { reason: string }) {
    const { id } = await readHeader(ctx, "Read which workflow is open");
    const since = await mark(ctx);
    await pickAction(ctx, "terminate-button", "Terminate");
    await ready(ctx, TERMINATE_DIALOG, "Wait for the Terminate Workflow dialog");
    await fill(ctx, `${TERMINATE_DIALOG} #workflow-termination-reason`, body.reason, "Give the reason");
    await click(ctx, `${TERMINATE_DIALOG} ${CONFIRM}`, "Confirm Terminate");
    const confirmed = await waitFor(ctx, { selector: "#workflow-termination-success-toast" }, "Wait for the page to confirm", TOAST_PATIENCE_MS);
    const answered = await answerTo(ctx, new RegExp(`/workflows/${escapeRegex(id)}/terminate$`), since);
    return { id, confirmed, answered };
  },

  /**
   * Requests cancellation of the open workflow from its page's primary
   * button and confirms. Unlike Terminate, the workflow hears the request
   * and runs its own cleanup before it stops.
   */
  async cancel(ctx: VerbContext) {
    const { id } = await readHeader(ctx, "Read which workflow is open");
    const since = await mark(ctx);
    await settle(ctx, () => readHeader(ctx, "Read the workflow's status"));
    await click(ctx, await byText(ctx, PRIMARY_ACTION, "Request Cancellation", "the Request Cancellation button"), "Click Request Cancellation");
    await ready(ctx, CANCEL_DIALOG, "Wait for the Cancel Workflow dialog");
    await click(ctx, `${CANCEL_DIALOG} ${CONFIRM}`, "Confirm the cancellation");
    const confirmed = await waitFor(ctx, { selector: "#workflow-cancelation-success-toast" }, "Wait for the page to confirm", TOAST_PATIENCE_MS);
    const answered = await answerTo(ctx, new RegExp(`/workflows/${escapeRegex(id)}/cancel$`), since);
    return { id, confirmed, answered };
  },

  /**
   * Resets the open, closed workflow to the first completed workflow task
   * after the activity `after` finished, giving `reason`. The dialog lists
   * event IDs only, so the verb reads the run's history (through the
   * fixture) for the ID a person would find in the Event History, then
   * picks it from the dialog's list. Done when the page says it was reset.
   */
  async reset(ctx: VerbContext, body: { after: string; reason: string }) {
    const { id } = await readHeader(ctx, "Read which workflow is open");
    const record = await control<{ resetPoints: { eventId: string; after: string }[] }>(ctx, "GET", "/__attest/workflow", null, {
      namespace: namespace(ctx),
      id,
    });
    const point = record.resetPoints.find((p) => p.after === body.after);
    if (!point) throw new Error(`${id} has no completed workflow task after ${body.after}; history has ${JSON.stringify(record.resetPoints)}`);
    const option = `${point.eventId} - WorkflowTaskCompleted`;
    const since = await mark(ctx);
    await settle(ctx, () => readHeader(ctx, "Read the workflow's status"));
    await click(ctx, await byText(ctx, PRIMARY_ACTION, "Reset", "the Reset button"), "Click Reset");
    await ready(ctx, RESET_DIALOG, "Wait for the Reset Workflow dialog");
    await click(ctx, `${RESET_DIALOG} [data-testid="workflow-reset-event-id-select-button"]`, "Open the list of reset points");
    await click(ctx, await byText(ctx, `${RESET_DIALOG} [role="option"]`, option, `the reset point ${option}`), `Pick ${option}`);
    await fill(ctx, `${RESET_DIALOG} #reset-reason`, body.reason, "Give the reason");
    await click(ctx, `${RESET_DIALOG} ${CONFIRM}`, "Confirm the reset");
    // No toast for a reset: the page says so in an alert that links the new run.
    const confirmed = await waitFor(ctx, { selector: RESET_ALERT }, "Wait for the page to say it was reset", TOAST_PATIENCE_MS);
    const answered = await answerTo(ctx, new RegExp(`/workflows/${escapeRegex(id)}/reset$`), since);
    return { id, eventId: point.eventId, confirmed, answered };
  },

  /**
   * Sends the open workflow the Update `name`, with no payload, and reads
   * the answer: the page's "Update successful", or the workflow's refusal,
   * which the dialog shows and keeps open. As with a signal, the dialog
   * offers the worker's Update names in a list when it knows them.
   */
  async update(ctx: VerbContext, body: { name: string }) {
    const { id } = await readHeader(ctx, "Read which workflow is open");
    const since = await mark(ctx);
    await pickAction(ctx, "update-button", "Send an Update");
    await ready(ctx, UPDATE_DIALOG, "Wait for the Send an Update dialog");
    const { value: form } = await settle(ctx, () =>
      read<{ picker: boolean }>(
        ctx,
        `(root) => {
          const dialog = root.querySelector(${JSON.stringify(UPDATE_DIALOG)});
          const shown = (el) => !!el && el.getBoundingClientRect().width > 0;
          return { picker: shown(dialog?.querySelector('[data-testid="update-select-button"]')) };
        }`,
        { type: "object", properties: { picker: { type: "boolean" } }, required: ["picker"], additionalProperties: false },
        "Read how the dialog asks for the Update",
      ),
    );
    if (form.picker) {
      await click(ctx, `${UPDATE_DIALOG} [data-testid="update-select-button"]`, "Open the Update list");
      await click(ctx, await byText(ctx, `${UPDATE_DIALOG} [role="option"]`, body.name, `the Update ${body.name}`), `Pick ${body.name}`);
    } else {
      await fill(ctx, `${UPDATE_DIALOG} #update-name`, body.name, "Type the Update's name");
    }
    await click(ctx, `${UPDATE_DIALOG} ${CONFIRM}`, "Submit the Update");
    const deadline = Date.now() + TOAST_PATIENCE_MS;
    let answer = { accepted: false, refusal: "" };
    for (;;) {
      answer = await read<{ accepted: boolean; refusal: string }>(
        ctx,
        `(root) => {
          const text = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();
          const accepted = [...document.querySelectorAll('[role="status"], [aria-live]')].some((el) => text(el).includes(${JSON.stringify(UPDATE_ACCEPTED)}));
          const dialog = root.querySelector(${JSON.stringify(UPDATE_DIALOG)});
          const refusal = [...(dialog?.querySelectorAll('div.alert[role="alert"]') ?? [])].map((a) => text(a.querySelector("p"))).find(Boolean) || "";
          return { accepted, refusal };
        }`,
        {
          type: "object",
          properties: { accepted: { type: "boolean" }, refusal: { type: "string" } },
          required: ["accepted", "refusal"],
          additionalProperties: false,
        },
        "Read the workflow's answer",
      );
      if (answer.accepted || answer.refusal || Date.now() >= deadline) break;
      await sleep(250);
    }
    const answered = await answerTo(ctx, new RegExp(`/workflows/${escapeRegex(id)}/update/${escapeRegex(body.name)}$`), since);
    return {
      id,
      chosen: form.picker ? "from the list" : "typed",
      outcome: answer.accepted ? "accepted" : answer.refusal ? "refused" : "no answer",
      refusal: answer.refusal,
      answered,
    };
  },

  /**
   * What the Send an Update dialog shows once the workflow has answered:
   * whether it is still open (it closes on success) and the refusal it
   * shows, if any.
   */
  async updateAnswer(ctx: VerbContext) {
    const { value, settled } = await settle(ctx, () =>
      read<{ open: boolean; refusal: string }>(
        ctx,
        `(root) => {
          const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
          const dialog = root.querySelector(${JSON.stringify(UPDATE_DIALOG)});
          const refusal = [...(dialog?.querySelectorAll('div.alert[role="alert"]') ?? [])].map((a) => text(a.querySelector("p"))).find(Boolean) || "";
          return { open: !!dialog, refusal };
        }`,
        { type: "object", properties: { open: { type: "boolean" }, refusal: { type: "string" } }, required: ["open", "refusal"], additionalProperties: false },
        "Read the Update dialog",
      ),
    );
    return { settled, open: value.open, refusal: value.refusal };
  },

  /** Follows the reset alert's link to the run the reset started, as a person does. */
  async openResetRun(ctx: VerbContext) {
    const { id } = await readHeader(ctx, "Read which workflow is open");
    // The old run's page may already carry a run ID in its address, so wait
    // for the one the alert links to, not for any run.
    const { href } = await read<{ href: string }>(
      ctx,
      `(root) => ({ href: root.querySelector(${JSON.stringify(`${RESET_ALERT} a`)})?.getAttribute("href") ?? "" })`,
      { type: "object", properties: { href: { type: "string" } }, required: ["href"], additionalProperties: false },
      "Read where the reset alert links",
    );
    const run = /\/workflows\/[^/]+\/([^/?]+)/.exec(href)?.[1];
    if (!run) throw new Error(`the reset alert links to "${href}", not to a run`);
    await click(ctx, `${RESET_ALERT} a`, "Follow the link to the new run");
    const moved = await waitForPath(ctx, `/namespaces/[^/]+/workflows/${escapeRegex(id)}/${escapeRegex(run)}(/[a-z-]+)?(\\?.*)?$`, "Wait for the new run's page");
    return { id, run, opened: moved.satisfied };
  },

  /**
   * Sends the open workflow the signal `name`, with no payload. When the
   * worker reports its signal names, the dialog offers them in a list and a
   * person picks one; otherwise they type it.
   */
  async signal(ctx: VerbContext, body: { name: string }) {
    const { id } = await readHeader(ctx, "Read which workflow is open");
    const since = await mark(ctx);
    await pickAction(ctx, "signal-button", "Send a Signal");
    await ready(ctx, SIGNAL_DIALOG, "Wait for the Send a Signal dialog");
    const { value: form } = await settle(ctx, () =>
      read<{ picker: boolean }>(
        ctx,
        `(root) => {
          const dialog = root.querySelector(${JSON.stringify(SIGNAL_DIALOG)});
          const shown = (el) => !!el && el.getBoundingClientRect().width > 0;
          return { picker: shown(dialog?.querySelector('[data-testid="signal-select-button"]')) };
        }`,
        { type: "object", properties: { picker: { type: "boolean" } }, required: ["picker"], additionalProperties: false },
        "Read how the dialog asks for the signal",
      ),
    );
    if (form.picker) {
      await click(ctx, `${SIGNAL_DIALOG} [data-testid="signal-select-button"]`, "Open the signal list");
      await click(ctx, await byText(ctx, `${SIGNAL_DIALOG} [role="option"]`, body.name, `the signal ${body.name}`), `Pick ${body.name}`);
    } else {
      await fill(ctx, `${SIGNAL_DIALOG} #signal-name`, body.name, "Type the signal's name");
    }
    await click(ctx, `${SIGNAL_DIALOG} ${CONFIRM}`, "Submit the signal");
    const confirmed = await waitFor(ctx, { selector: "#workflow-signal-success-toast" }, "Wait for the page to confirm", TOAST_PATIENCE_MS);
    const answered = await answerTo(ctx, new RegExp(`/workflows/${escapeRegex(id)}/signal/${escapeRegex(body.name)}$`), since);
    return { id, chosen: form.picker ? "from the list" : "typed", confirmed, answered };
  },

  /**
   * Selects every workflow the list shows with the header checkbox, then
   * terminates them in one batch, giving `reason`. Reports what was listed
   * and what the selection held, so a check can tell they were the same.
   */
  async terminateListed(ctx: VerbContext, body: { reason: string }) {
    await ready(ctx, ROWS, "Wait for the list's rows");
    const since = await mark(ctx);
    await click(ctx, '[data-testid="batch-actions-checkbox-label"]', "Select all Workflows");
    const { value: selection } = await settle(ctx, () =>
      read<{ listed: string[]; selected: string[]; summary: string }>(
        ctx,
        `(root) => {
          const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
          const rows = [...root.querySelectorAll(${JSON.stringify(ROWS)})];
          const id = (row) => text(row.querySelector('a[href*="/workflows/"]'));
          return {
            listed: rows.map(id),
            selected: rows.filter((row) => row.querySelector('[data-testid="batch-checkbox"] input')?.checked).map(id),
            summary: [...root.querySelectorAll("thead th span")].map(text).find((t) => / selected$/.test(t)) || "",
          };
        }`,
        {
          type: "object",
          properties: {
            listed: { type: "array", items: { type: "string" } },
            selected: { type: "array", items: { type: "string" } },
            summary: { type: "string" },
          },
          required: ["listed", "selected", "summary"],
          additionalProperties: false,
        },
        "Read what is selected",
        "thead",
      ),
    );
    await click(ctx, '[data-testid="bulk-terminate-button"]', "Terminate the selected workflows");
    // With one workflow selected the UI opens its single Terminate Workflow
    // dialog and terminates that run directly; with more, the batch dialog
    // starts a batch operation (workflows-with-new-search.svelte, 2.61.0).
    // A person fills whichever appears.
    await ready(ctx, `${BATCH_DIALOG}, ${TERMINATE_DIALOG}`, "Wait for the Terminate dialog");
    const one = selection.selected.length === 1;
    const dialog = one ? TERMINATE_DIALOG : BATCH_DIALOG;
    const reasonBox = one ? "#workflow-termination-reason" : 'input[id^="bulk-action-reason"]';
    await fill(ctx, `${dialog} ${reasonBox}`, body.reason, "Give the reason");
    await click(ctx, `${dialog} ${CONFIRM}`, "Confirm Terminate");
    const toast = one ? "#workflow-termination-success-toast" : "#batch-terminate-success-toast";
    const confirmed = await waitFor(ctx, { selector: toast }, "Wait for the page to confirm", TOAST_PATIENCE_MS);
    const answered = await answerTo(ctx, one ? /\/workflows\/[^/]+\/terminate(\?|$)/ : /\/batch-operations\/[^/]+$/, since);
    const listed = [...selection.listed].sort();
    const selected = [...selection.selected].sort();
    return {
      listed: listed.join(", "),
      selected: selected.join(", "),
      everyListed: listed.length > 0 && JSON.stringify(listed) === JSON.stringify(selected),
      summary: selection.summary,
      confirmed,
      answered,
    };
  },

  /**
   * Opens Start Workflow above the list, fills Workflow ID, Task Queue and
   * Workflow Type, leaves the input empty, and clicks Start Workflow once.
   */
  async start(ctx: VerbContext, body: { type: string; id: string; taskQueue: string }) {
    await goto(ctx, `${origin(ctx)}/namespaces/${namespace(ctx)}/workflows`, "Open the workflows list");
    await ready(ctx, ROWS, "Wait for the list's rows");
    await click(ctx, await byText(ctx, "a", "Start Workflow", "the Start Workflow link"), "Open the Start Workflow form");
    await waitForPath(ctx, `/namespaces/[^/]+/workflows/start-workflow(\\?.*)?$`, "Wait for the form's page");
    await ready(ctx, START_HEADING, "Wait for the form");
    const since = await mark(ctx);
    await fill(ctx, "#workflowId", body.id, "Enter the Workflow ID");
    await fill(ctx, "#taskQueue", body.taskQueue, "Enter the Task Queue");
    await fill(ctx, "#workflowType", body.type, "Enter the Workflow Type");
    return submitStart(ctx, body.id, since);
  },

  /**
   * From the open workflow's page: More Actions, Start Workflow Like This
   * One, which copies its type, task queue and input into the form. Gives the
   * copy the Workflow ID `id`, edits the copied JSON into `input` in place
   * with real keystrokes, and clicks Start Workflow once.
   */
  async startLike(ctx: VerbContext, body: { id: string; input: string }) {
    const since = await mark(ctx);
    await pickAction(ctx, "start-workflow-button", "Start Workflow Like This One");
    await waitForPath(ctx, `/namespaces/[^/]+/workflows/start-workflow\\?.*`, "Wait for the form's page");
    await ready(ctx, START_HEADING, "Wait for the form");
    // The form fetches the copied workflow's input after it renders.
    const { value: copied } = await settle(ctx, () => readStartInput(ctx));
    await fill(ctx, "#workflowId", body.id, "Enter the new Workflow ID");
    await editInput(ctx, copied, body.input);
    const { value: entered } = await settle(ctx, () => readStartInput(ctx));
    const asGiven = compact(entered) === compact(body.input);
    return { ...(await submitStart(ctx, body.id, since)), input: compact(entered), asGiven };
  },

  /** Follows the "Workflow started successfully" confirmation to the new run's page. */
  async openStarted(ctx: VerbContext) {
    const link = await byText(ctx, "a", STARTED_LINK, "the confirmation's link", 5_000);
    await click(ctx, link, "Follow the confirmation");
    // The run's page opens on whichever tab the browser last chose (Timeline by default).
    const landed = await waitForPath(ctx, `/namespaces/[^/]+/workflows/[^/]+/[^/]+(/[a-z-]+)?(\\?.*)?$`, "Wait for the run's page");
    await ready(ctx, '[data-testid="workflow-id-heading"]', "Wait for the workflow's heading");
    const header = await readHeader(ctx, "Read the workflow's heading");
    return { opened: landed.satisfied, id: header.id };
  },

  /**
   * The reason the Event History records for the workflow's termination:
   * opens the Event History tab, expands the Workflow Execution Terminated
   * event, and reads its Reason.
   */
  async terminationReason(ctx: VerbContext) {
    await click(ctx, '[data-testid="history-tab"]', "Open the Event History tab");
    await waitForPath(ctx, `/namespaces/[^/]+/workflows/[^/]+/[^/]+/history(\\?.*)?$`, "Wait for the Event History");
    await ready(ctx, '[data-testid="event-summary-row"]', "Wait for the events");
    const { value: event } = await settle(ctx, () =>
      read<{ eventId: string }>(
        ctx,
        `(root) => {
          // The event type's icon carries a title ("Workflow") that textContent
          // would prepend; read only the words a person sees beside it.
          const words = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\\s+/g, " ").trim();
          const row = [...root.querySelectorAll('[data-testid="event-summary-row"]')]
            .find((r) => [...r.querySelectorAll("td p")].some((p) => words(p) === "Workflow Execution Terminated"));
          return { eventId: row?.getAttribute("data-eventid") || "" };
        }`,
        { type: "object", properties: { eventId: { type: "string" } }, required: ["eventId"], additionalProperties: false },
        "Find the Workflow Execution Terminated event",
      ),
    );
    if (!event.eventId) return { event: "none", reason: "", settled: true };
    const row = `[data-testid="event-summary-row"][data-eventid="${event.eventId}"]`;
    await click(ctx, `${row} button[aria-label="Expand details"]`, "Expand the event");
    await ready(ctx, '[data-testid="event-summary-row-expanded"]', "Wait for the event's details");
    const { value, settled } = await settle(ctx, () =>
      read<{ reason: string }>(
        ctx,
        `(root) => {
          const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
          const details = root.querySelector('[data-testid="event-summary-row-expanded"]');
          // Each detail is a label beside its value: "Reason" then the text given.
          const label = [...(details?.querySelectorAll("div") ?? [])].find((d) => d.children.length === 0 && text(d) === "Reason");
          return { reason: text(label?.nextElementSibling) };
        }`,
        { type: "object", properties: { reason: { type: "string" } }, required: ["reason"], additionalProperties: false },
        "Read the event's reason",
        '[data-testid="event-summary-row-expanded"]',
      ),
    );
    return { event: "Workflow Execution Terminated", reason: value.reason, settled };
  },

  /**
   * What the Start Workflow form's error alert says: which workflow is
   * already running, and which workflow its "View the running workflow"
   * link opens.
   */
  async startRefusal(ctx: VerbContext) {
    const { value, settled } = await settle(ctx, () =>
      read<{ message: string; link: string; href: string }>(
        ctx,
        `(root) => {
          const text = (el) => (el?.textContent || "").replace(/\\s+/g, " ").trim();
          const alert = [...root.querySelectorAll('main [role="alert"]')].find((a) => text(a));
          const link = alert?.querySelector("a");
          return { message: text(alert?.querySelector("p")), link: text(link), href: link?.getAttribute("href") || "" };
        }`,
        {
          type: "object",
          properties: { message: { type: "string" }, link: { type: "string" }, href: { type: "string" } },
          required: ["message", "link", "href"],
          additionalProperties: false,
        },
        "Read the form's error",
        'main [role="alert"]',
      ),
    );
    // "Workflow execution is already running. WorkflowId: order-1003, RunId: …"
    const running = /already running/i.test(value.message) ? (/WorkflowId: ([^,\s]+)/.exec(value.message)?.[1] ?? "") : "";
    const linked = /\/workflows\/([^/]+)\//.exec(value.href)?.[1];
    return {
      settled,
      message: value.message,
      runningId: running,
      link: value.link,
      linkedId: linked ? decodeURIComponent(linked) : "",
    };
  },
};

export const verbsMeta = {
  terminate: { title: "Terminate the workflow" },
  cancel: { title: "Request the workflow's cancellation" },
  reset: { title: "Reset the workflow to a point in its history" },
  openResetRun: { title: "Open the run the reset started" },
  update: { title: "Send the workflow an Update" },
  updateAnswer: { title: "Read the Update's answer" },
  signal: { title: "Send the workflow a signal" },
  terminateListed: { title: "Terminate every listed workflow" },
  start: { title: "Start a workflow from the form" },
  startLike: { title: "Start a workflow like this one" },
  openStarted: { title: "Open the started run" },
  terminationReason: { title: "Read the termination's reason" },
  startRefusal: { title: "Read why the start was refused" },
};
