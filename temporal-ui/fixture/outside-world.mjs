// What the store's world outside Temporal remembers: the charges and refunds
// its payment processor took, and which namespaces have the shipping-label
// fix deployed. Activities write it; checks read it through the gate. A
// workflow's history says what Temporal decided; this says what happened to
// the customer, which is the difference a reset to the wrong point makes.
const payments = new Map();
const fixed = new Set();

function account(namespace, orderId) {
  const key = `${namespace}/${orderId}`;
  if (!payments.has(key)) payments.set(key, { charges: 0, refunds: 0 });
  return payments.get(key);
}

export function recordCharge(namespace, orderId) {
  account(namespace, orderId).charges += 1;
}

export function recordRefund(namespace, orderId) {
  account(namespace, orderId).refunds += 1;
}

export function paymentsFor(namespace, orderId) {
  return { ...account(namespace, orderId) };
}

export function deployLabelFix(namespace) {
  fixed.add(namespace);
}

export function labelFixDeployed(namespace) {
  return fixed.has(namespace);
}
