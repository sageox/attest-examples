---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s store has an order \"{id}\" that hit a bug in its workflow code"
---

# Business Action: An order stuck on a bug in its own code

A fresh namespace holding a quiet day (one order shipped, one healthy order
waiting for approval) and one more order whose workflow code throws. That
order never fails: Temporal retries its workflow task, it stays Running, and
after five failures in a row Temporal flags it as having a problem. Returns
once it is flagged, about a minute in, and opens the workflows list.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-order-hit-bug
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      dataset: "a quiet day"
      order: $ID
      outcome: "bug-in-code"
    assert:
      - expr: '.status == "completed"'
        check: the fixture created a namespace and Temporal flagged the order's problem
      - expr: '.data.total == "3"'
        check: Temporal lists all three orders
  - call:
      surface: web
      module: fixture
      verb: openWorkflows
    assert:
      - expr: '.data.opened == true'
        check: the workflows list opened and showed its rows
```
