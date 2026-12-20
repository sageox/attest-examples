// The fixture's side of Temporal: namespaces, the store's worker, and seeding
// workflows into exactly the states a scenario names, through Temporal's own
// client. Nothing here writes to Temporal's database directly.
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Client, Connection } from "@temporalio/client";
import { NativeConnection, Worker, bundleWorkflowCode } from "@temporalio/worker";
import * as activities from "./activities.mjs";
import { deployLabelFix, paymentsFor } from "./outside-world.mjs";

export const TASK_QUEUE = "orders";

/** The status names the Web UI shows, keyed by the client's enum names. */
export const STATUS = {
  RUNNING: "Running",
  COMPLETED: "Completed",
  FAILED: "Failed",
  CANCELLED: "Canceled",
  TERMINATED: "Terminated",
  CONTINUED_AS_NEW: "Continued as New",
  TIMED_OUT: "Timed Out",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls `probe` until it returns a value other than undefined, or fails with `what` after `timeoutMs`. */
async function until(what, probe, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      const value = await probe();
      if (value !== undefined) return value;
    } catch (error) {
      last = error;
    }
    await sleep(250);
  }
  throw new Error(`${what} within ${timeoutMs / 1000} s${last ? `: ${last.message}` : ""}`);
}

export async function openStore(address) {
  const connection = await Connection.connect({ address });
  const native = await NativeConnection.connect({ address });
  // Bundled once: every namespace's worker runs the same workflow code.
  // Paths in failure stack traces, which the Web UI shows, are made relative
  // to the example: both in the bundle (workflow failures) and on the worker
  // (activity failures). See failure-converter.mjs.
  const failureConverterPath = fileURLToPath(new URL("./failure-converter.mjs", import.meta.url));
  const workflowBundle = await bundleWorkflowCode({
    workflowsPath: fileURLToPath(new URL("./workflows.ts", import.meta.url)),
    failureConverterPath,
    logger: { log() {}, trace() {}, debug() {}, info() {}, warn: console.warn, error: console.error },
  });
  const workers = new Map();

  // Fixed identities: the SDKs default to "<pid>@<hostname>", which the Web UI
  // shows on every event and on the Workers tab, so this machine's name would
  // appear in published screenshots.
  const client = (namespace) => new Client({ connection, namespace, identity: "store-fixture" });

  async function serverVersion() {
    const info = await connection.workflowService.getSystemInfo({});
    return info.serverVersion;
  }

  /**
   * A new namespace of its own for one scenario, so scenarios never see each
   * other's workflows and can run side by side. Ready when the frontend
   * resolves it and its visibility answers, and its worker polls.
   */
  async function createNamespace(label) {
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(label)) throw new Error(`not a namespace label: ${label}`);
    const namespace = `${label}-${randomBytes(3).toString("hex")}`;
    await connection.workflowService.registerNamespace({
      namespace,
      workflowExecutionRetentionPeriod: { seconds: 24 * 60 * 60 },
    });
    await until(`namespace ${namespace} did not become usable`, async () => {
      await connection.workflowService.listWorkflowExecutions({ namespace, pageSize: 1 });
      return true;
    });
    const worker = await Worker.create({
      connection: native,
      namespace,
      taskQueue: TASK_QUEUE,
      workflowBundle,
      activities,
      dataConverter: { failureConverterPath },
      identity: "store-worker",
    });
    workers.set(namespace, { worker, running: worker.run() });
    return namespace;
  }

  /** What one seed entry is started as, and the status each of its runs ends in. */
  function plan(entry) {
    const id = String(entry.id ?? "");
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(id)) throw new Error(`not a workflow ID: ${id}`);
    if (entry.kind === "report") {
      const days = Number(entry.days ?? 0);
      if (!Number.isInteger(days) || days < 0 || days > 5) throw new Error(`report ${id}: days must be 0 to 5`);
      return { id, type: "nightlyReport", args: [{ day: 1, daysLeft: days }], expect: "COMPLETED", runs: days + 1 };
    }
    if (entry.kind === "batch") {
      const orders = (entry.orders ?? []).map(String);
      return { id, type: "shipBatch", args: [{ batchId: id, orders }], expect: "COMPLETED", runs: 1, children: orders };
    }
    if (entry.kind !== "order") throw new Error(`unknown kind: ${entry.kind}`);
    const outcome = entry.outcome;
    const then = entry.then ?? null;
    const expect =
      then === "cancel" ? "CANCELLED"
      : then === "terminate" ? "TERMINATED"
      : {
          ships: "COMPLETED",
          declined: "FAILED",
          "awaits-approval": "RUNNING",
          "awaits-pickup": "RUNNING",
          "gateway-down": "RUNNING",
          "label-rejected": "FAILED",
          "times-out": "TIMED_OUT",
          "bug-in-code": "RUNNING",
        }[outcome];
    if (!expect) throw new Error(`order ${id}: unknown outcome ${outcome}`);
    const input = { orderId: id, outcome: outcome === "times-out" ? "never-finishes" : outcome };
    return {
      id,
      type: "processOrder",
      args: [input],
      expect,
      runs: 1,
      then,
      reason: entry.reason ?? "",
      // Two seconds: long enough to start and record its first task, short enough to wait out.
      timeout: outcome === "times-out" ? "2 seconds" : undefined,
      pendingRetries: outcome === "gateway-down",
      reportedProblem: outcome === "bug-in-code",
      // Running either way; a scenario about a paid order needs the charge taken first.
      paid: outcome === "awaits-pickup",
    };
  }

  /**
   * Starts every workflow in `entries`, in order, and returns once each has
   * reached the status it was asked for and the namespace's visibility, which
   * the Web UI lists from, shows every run so. A stuck order is also
   * returned only after its payment has failed and been retried at least once.
   */
  async function seed(namespace, entries) {
    if (!workers.has(namespace)) throw new Error(`no fixture namespace ${namespace}`);
    const temporal = client(namespace);
    const schedules = entries.filter((entry) => entry.kind === "schedule");
    const plans = entries.filter((entry) => entry.kind !== "schedule").map(plan);
    for (const entry of schedules) await createSchedule(temporal, entry);
    for (const p of plans) {
      const handle = await temporal.workflow.start(p.type, {
        taskQueue: TASK_QUEUE,
        workflowId: p.id,
        args: p.args,
        workflowExecutionTimeout: p.timeout,
      });
      p.firstRunId = handle.firstExecutionRunId;
      if (p.then) {
        // Act only once the order is under way, as an operator would.
        await until(`${p.id} did not start`, async () =>
          (await handle.describe()).historyLength >= 3 ? true : undefined,
        );
        if (p.then === "cancel") await handle.cancel();
        else if (p.then === "terminate") await handle.terminate(p.reason || "Stopped by the fixture");
        else throw new Error(`${p.id}: unknown action ${p.then}`);
      }
    }
    const runs = [];
    for (const p of plans) {
      const handle = temporal.workflow.getHandle(p.id);
      const final = await until(`${p.id} never reached ${STATUS[p.expect]}`, async () => {
        const described = await handle.describe();
        if (described.status.name !== p.expect) return undefined;
        if (p.pendingRetries && !((described.raw.pendingActivities?.[0]?.attempt ?? 0) >= 2)) return undefined;
        if (p.paid && paymentsFor(namespace, p.id).charges < 1) return undefined;
        return described;
      });
      runs.push({ id: p.id, runId: final.runId, status: STATUS[p.expect], type: p.type, runs: p.runs, children: p.children ?? [] });
    }
    const expected = plans.reduce((sum, p) => sum + p.runs + (p.children?.length ?? 0), 0);
    const listed = await until(`visibility never listed all ${expected} runs`, async () => {
      const seen = [];
      for await (const info of temporal.workflow.list()) seen.push(info);
      if (seen.length !== expected) return undefined;
      // Every seeded workflow's latest run must be listed in its final status.
      for (const run of runs) {
        const row = seen.find((info) => info.workflowId === run.id && info.runId === run.runId);
        if (!row || STATUS[row.status.name] !== run.status) return undefined;
      }
      return seen;
    });
    for (const p of plans.filter((plan) => plan.reportedProblem)) {
      // A workflow whose own code throws stays Running; Temporal retries its
      // workflow task and, after the fifth failure in a row (dynamic config
      // system.numConsecutiveWorkflowTaskProblemsToTriggerSearchAttribute,
      // default 5), sets TemporalReportedProblems, which the UI's "Failures"
      // view queries. With the server's own retry backoff that takes about a
      // minute; the fixture keeps the default rather than tune the server.
      await until(
        `${p.id} was never flagged in TemporalReportedProblems`,
        async () => {
          const query = `WorkflowId = "${p.id}" AND TemporalReportedProblems IS NOT NULL`;
          for await (const info of temporal.workflow.list({ query })) return info;
          return undefined;
        },
        150_000,
      );
    }
    const counts = {};
    for (const info of listed) counts[STATUS[info.status.name]] = (counts[STATUS[info.status.name]] ?? 0) + 1;
    return { namespace, workflows: runs, total: listed.length, counts, schedules: schedules.map((entry) => entry.id) };
  }

  /**
   * A schedule that starts the nightly report once a day, at an hour twelve
   * hours from now, so it never fires during a scenario and the only runs are
   * the ones a person starts. Ready once the schedules list, which the Web UI
   * reads from visibility, shows it.
   */
  async function createSchedule(temporal, entry) {
    const id = String(entry.id ?? "");
    if (!/^[a-z][a-z0-9-]{0,40}$/.test(id)) throw new Error(`not a schedule ID: ${id}`);
    const hour = (new Date().getUTCHours() + 12) % 24;
    await temporal.schedule.create({
      scheduleId: id,
      spec: { cronExpressions: [`0 ${hour} * * *`] },
      action: {
        type: "startWorkflow",
        workflowType: "nightlyReport",
        args: [{ day: 1, daysLeft: 0 }],
        taskQueue: TASK_QUEUE,
        workflowId: `${id}-run`,
      },
    });
    await until(`schedule ${id} was never listed`, async () => {
      for await (const listed of temporal.schedule.list()) if (listed.scheduleId === id) return true;
      return undefined;
    });
  }

  /** What Temporal holds for a schedule: paused or not, its note, and the runs it started, newest first. */
  async function describeSchedule(namespace, scheduleId) {
    const temporal = client(namespace);
    const described = await temporal.schedule.getHandle(scheduleId).describe();
    const runs = [];
    for (const action of [...(described.info.recentActions ?? [])].reverse()) {
      const started = action.action;
      const run = await temporal.workflow.getHandle(started.workflow.workflowId, started.workflow.firstExecutionRunId).describe();
      runs.push({ workflowId: started.workflow.workflowId, status: STATUS[run.status.name] ?? run.status.name });
    }
    return {
      scheduleId,
      paused: described.state.paused,
      note: described.state.note ?? "",
      actions: described.info.numActionsTaken,
      runs,
    };
  }

  /**
   * What Temporal itself holds for a workflow's latest run, the check behind a
   * check made on screen, plus what the payment processor took for it.
   * `resetPoints` are the run's completed workflow tasks, each with the last
   * activity completed before it: what a person reads in the history to pick
   * where a reset should rewind to.
   */
  async function describe(namespace, workflowId) {
    const handle = client(namespace).workflow.getHandle(workflowId);
    const described = await handle.describe();
    const history = await handle.fetchHistory();
    let reason = "";
    let lastCompleted = "";
    const updates = [];
    const scheduled = new Map();
    const resetPoints = [];
    for (const event of history.events ?? []) {
      const id = String(event.eventId);
      if (event.workflowExecutionTerminatedEventAttributes) reason = event.workflowExecutionTerminatedEventAttributes.reason ?? "";
      if (event.activityTaskScheduledEventAttributes) scheduled.set(id, event.activityTaskScheduledEventAttributes.activityType?.name ?? "");
      if (event.activityTaskCompletedEventAttributes) {
        lastCompleted = scheduled.get(String(event.activityTaskCompletedEventAttributes.scheduledEventId)) ?? "";
      }
      if (event.workflowTaskCompletedEventAttributes) resetPoints.push({ eventId: id, after: lastCompleted });
      if (event.workflowExecutionUpdateAcceptedEventAttributes) {
        updates.push(event.workflowExecutionUpdateAcceptedEventAttributes.acceptedRequest?.input?.name ?? "");
      }
    }
    return {
      workflowId,
      runId: described.runId,
      status: STATUS[described.status.name] ?? described.status.name,
      reason,
      payments: paymentsFor(namespace, workflowId),
      resetPoints,
      // The Updates the history records as accepted, by name; a refused one is never recorded.
      updates,
      pendingActivities: (described.raw.pendingActivities ?? []).map((a) => ({
        type: a.activityType?.name ?? "",
        attempt: a.attempt ?? 0,
      })),
    };
  }

  async function close() {
    for (const { worker, running } of workers.values()) {
      worker.shutdown();
      await running.catch(() => {});
    }
    await native.close();
    await connection.close();
  }

  /** Ships the shipping-label fix to `namespace`'s worker: later label attempts there succeed. */
  function deployFix(namespace) {
    if (!workers.has(namespace)) throw new Error(`no fixture namespace ${namespace}`);
    deployLabelFix(namespace);
    return { namespace, deployed: true };
  }

  return { serverVersion, createNamespace, seed, describe, describeSchedule, deployFix, close };
}
