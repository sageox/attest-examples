import assert from "node:assert/strict";
import { test } from "node:test";
import { ExchangeLog, namespaceParam } from "./gate-core.mjs";

test("the log lists entries under a prefix, newer than a given id", () => {
  let t = 0;
  const log = new ExchangeLog(() => ++t);
  const a = log.open("GET", "/api/v1/namespaces/orders-1/workflows");
  log.open("GET", "/api/v1/namespaces/other-2/workflows");
  const c = log.open("GET", "/api/v1/namespaces/orders-1/workflows/count");
  log.answered(a, 200);
  log.consumed(a);
  const mine = log.list("/api/v1/namespaces/orders-1");
  assert.deepEqual(mine.map((e) => e.id), [a.id, c.id]);
  assert.equal(mine[0].status, 200);
  assert.ok(mine[0].consumedAt > mine[0].receivedAt);
  assert.equal(mine[1].consumedAt, null);
  assert.deepEqual(log.list("/api/v1/namespaces/orders-1", a.id).map((e) => e.id), [c.id]);
});

test("the log drops the oldest entries past its limit", () => {
  const log = new ExchangeLog(Date.now, 2);
  for (let i = 0; i < 3; i++) log.open("GET", `/api/${i}`);
  assert.deepEqual(log.list().map((e) => e.path), ["/api/1", "/api/2"]);
});

test("a namespace parameter must be a plain fixture name", () => {
  assert.equal(namespaceParam("orders-a1b2c3"), "orders-a1b2c3");
  for (const bad of ["", "../x", "Orders", "a/b", 7, undefined]) assert.throws(() => namespaceParam(bad));
});
