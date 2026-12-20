// The store's activities. They do no real work: what they return or throw is
// all the Web UI ever shows of them.
import { ApplicationFailure } from "@temporalio/common";

export async function reserveInventory(orderId) {
  return `reserved ${orderId}`;
}

export async function chargeCard(orderId, gatewayDown) {
  // Retryable on purpose: the order stays Running with this activity pending,
  // its attempt count climbing, until someone acts on it.
  if (gatewayDown) throw ApplicationFailure.retryable("Payment gateway unavailable", "GatewayUnavailable");
  return `charged ${orderId}`;
}

export async function shipOrder(orderId) {
  return `shipped ${orderId}`;
}
