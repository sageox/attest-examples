// The store's activities. They do no real work: what they return or throw is
// all the Web UI ever shows of them, plus the payments they record in the
// store's outside world (outside-world.mjs).
import { Context } from "@temporalio/activity";
import { ApplicationFailure } from "@temporalio/common";
import { labelFixDeployed, recordCharge, recordRefund } from "./outside-world.mjs";

const namespace = () => Context.current().info.workflowNamespace;

export async function reserveInventory(orderId) {
  return `reserved ${orderId}`;
}

export async function chargeCard(orderId, gatewayDown) {
  // Retryable on purpose: the order stays Running with this activity pending,
  // its attempt count climbing, until someone acts on it.
  if (gatewayDown) throw ApplicationFailure.retryable("Payment gateway unavailable", "GatewayUnavailable");
  recordCharge(namespace(), orderId);
  return `charged ${orderId}`;
}

export async function refundCard(orderId) {
  recordRefund(namespace(), orderId);
  return `refunded ${orderId}`;
}

export async function shipOrder(orderId, labelBug = false) {
  // Non-retryable: a bug in label code fails the same way on every attempt,
  // so the order fails until the fix is deployed and someone resets it.
  if (labelBug && !labelFixDeployed(namespace())) {
    throw ApplicationFailure.nonRetryable("Carrier rejected the shipping label: address line 2 is too long", "LabelRejected");
  }
  return `shipped ${orderId}`;
}
