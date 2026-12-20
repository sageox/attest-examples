---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s store has had a day of orders"
---

# Business Action: A day of orders

A fresh namespace holding one workflow in every state the Web UI shows:
seven orders (shipped, declined, waiting for approval, stuck on the payment
gateway, timed out, canceled, terminated as a duplicate), a nightly report
that continued as new twice, and a batch that shipped two child orders.
Thirteen runs. Opens the namespace's workflows list.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-day-of-orders
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      dataset: "a day of orders"
    assert:
      - expr: '.status == "completed"'
        check: the fixture created a namespace and Temporal ran every workflow to its state
      - expr: '.data.total == "13"'
        check: Temporal lists all thirteen runs
  - call:
      surface: web
      module: fixture
      verb: openWorkflows
    assert:
      - expr: '.data.opened == true'
        check: the workflows list opened and showed its rows
```
