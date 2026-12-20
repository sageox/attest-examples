import assert from "node:assert/strict";
import { test } from "node:test";
import { ApplicationFailure, defaultPayloadConverter } from "@temporalio/common";
import { failureConverter, relativePaths } from "./failure-converter.mjs";

const ROOT = "/Users/person/src/checkouts/attest-examples/temporal-ui";

test("makes the example's paths relative and keeps the rest of the trace", () => {
  const trace = [
    "ApplicationFailure: Payment gateway unavailable",
    `    at ApplicationFailure.retryable (${ROOT}/node_modules/@temporalio/common/lib/failure.js:195:16)`,
    `    at chargeCard (file://${ROOT}/fixture/activities.mjs:12:30)`,
    `${ROOT}/workflow-bundle-df91b83da6e0bdbff51e.js:7053`,
  ].join("\n");
  assert.equal(
    relativePaths(trace),
    [
      "ApplicationFailure: Payment gateway unavailable",
      "    at ApplicationFailure.retryable (./node_modules/@temporalio/common/lib/failure.js:195:16)",
      "    at chargeCard (./fixture/activities.mjs:12:30)",
      "./workflow-bundle-df91b83da6e0bdbff51e.js:7053",
    ].join("\n"),
  );
});

test("hides the owner of any other home directory path", () => {
  assert.equal(relativePaths("at x (/home/person/elsewhere/a.js:1:1)"), "at x (~/elsewhere/a.js:1:1)");
});

test("a failure and its cause carry no home directory", () => {
  const cause = new Error("socket closed");
  cause.stack = `Error: socket closed\n    at connect (${ROOT}/fixture/activities.mjs:3:9)`;
  const error = ApplicationFailure.create({ message: "Payment declined: card expired", nonRetryable: true, cause });
  error.stack = `ApplicationFailure: Payment declined: card expired\n    at processOrder (${ROOT}/fixture/workflows.ts:40:11)`;
  const failure = failureConverter.errorToFailure(error, defaultPayloadConverter);
  assert.equal(failure.message, "Payment declined: card expired");
  assert.match(failure.stackTrace, /\(\.\/fixture\/workflows\.ts:40:11\)/);
  assert.match(failure.cause.stackTrace, /\(\.\/fixture\/activities\.mjs:3:9\)/);
  assert.doesNotMatch(JSON.stringify(failure), /\/Users\//);
});
