// The workflows of a small, invented online store. The fixture's worker runs
// them for real, so every status, failure, pending activity and event the Web
// UI shows comes from Temporal itself, never from a stub.
//
// Each order's input says how it will go, so a scenario can ask for "an order
// that is declined" and get one, every time.
import {
  ApplicationFailure,
  CancellationScope,
  condition,
  continueAsNew,
  defineSignal,
  defineUpdate,
  executeChild,
  isCancellation,
  proxyActivities,
  setHandler,
  sleep,
} from "@temporalio/workflow";

export type OrderOutcome =
  | "ships"
  | "declined"
  | "awaits-approval"
  | "awaits-pickup"
  | "gateway-down"
  | "label-rejected"
  | "never-finishes"
  | "bug-in-code";

export interface OrderInput {
  orderId: string;
  outcome: OrderOutcome;
}

interface Activities {
  reserveInventory(orderId: string): Promise<string>;
  chargeCard(orderId: string, gatewayDown: boolean): Promise<string>;
  refundCard(orderId: string): Promise<string>;
  shipOrder(orderId: string, labelBug: boolean): Promise<string>;
}

// A second between attempts and at most five keeps a stuck order's retries
// visible within a few seconds without flooding the dev server.
const { reserveInventory, chargeCard, refundCard, shipOrder } = proxyActivities<Activities>({
  startToCloseTimeout: "10 seconds",
  retry: { initialInterval: "1 second", backoffCoefficient: 2, maximumInterval: "5 seconds" },
});

export const approve = defineSignal("approve");
export const expedite = defineUpdate<string>("expedite");

export async function processOrder(input: OrderInput): Promise<string> {
  let charged = false;
  let express = false;
  // An Update answers the caller, unlike a signal, and its validator can
  // refuse one before Temporal records anything: a refused Update leaves no
  // event in the history.
  setHandler(
    expedite,
    () => {
      express = true;
      return `${input.orderId} ships express`;
    },
    {
      validator: () => {
        if (charged) throw new Error(`Too late to change shipping: ${input.orderId} is already paid and packed`);
      },
    },
  );
  try {
    return await fulfil(input, () => {
      charged = true;
    }).then((shipped) => (express ? `${shipped} by express` : shipped));
  } catch (error) {
    // A cancellation is a request the order honors: it gives back what it
    // took, then stops. A terminate never reaches this code, which is the
    // whole difference between the Web UI's two buttons.
    if (charged && isCancellation(error)) {
      await CancellationScope.nonCancellable(() => refundCard(input.orderId));
    }
    throw error;
  }
}

async function fulfil(input: OrderInput, paid: () => void): Promise<string> {
  await reserveInventory(input.orderId);
  if (input.outcome === "bug-in-code") {
    // Not an ApplicationFailure: the TypeScript SDK fails the workflow *task*
    // and retries it, so the order stays Running with a problem only its
    // history shows, the way a code bug looks in production.
    const order: { lines?: { sku: string }[] } = {};
    return order.lines![0]!.sku;
  }
  if (input.outcome === "declined") {
    throw ApplicationFailure.nonRetryable("Payment declined: card expired", "PaymentDeclined");
  }
  if (input.outcome === "never-finishes") {
    // Only an execution timeout, a cancel or a terminate ends this order.
    await sleep("30 days");
  }
  if (input.outcome === "awaits-approval") {
    let approved = false;
    setHandler(approve, () => {
      approved = true;
    });
    await condition(() => approved);
  }
  await chargeCard(input.orderId, input.outcome === "gateway-down");
  paid();
  if (input.outcome === "awaits-pickup") {
    // Paid and packed, waiting for the carrier: only a cancel or a terminate
    // interrupts it.
    await sleep("30 days");
  }
  return shipOrder(input.orderId, input.outcome === "label-rejected");
}

export interface ReportInput {
  day: number;
  daysLeft: number;
}

/** A report that rolls over to a fresh run each day, the way a long-lived workflow keeps its history short. */
export async function nightlyReport(input: ReportInput): Promise<string> {
  if (input.daysLeft > 0) {
    await continueAsNew<typeof nightlyReport>({ day: input.day + 1, daysLeft: input.daysLeft - 1 });
  }
  return `report for day ${input.day}`;
}

export interface BatchInput {
  batchId: string;
  orders: string[];
}

/** Ships a batch of orders, each as a child workflow of the batch. */
export async function shipBatch(input: BatchInput): Promise<string> {
  for (const orderId of input.orders) {
    await executeChild(processOrder, { workflowId: orderId, args: [{ orderId, outcome: "ships" }] });
  }
  return `${input.orders.length} orders shipped`;
}
