---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s store has an order \"{id}\" that failed when the carrier rejected its label"
---

# Business Action: An order that failed on a bug in its label code

A fresh namespace holding a quiet day and one more order that charged the
card, then failed: the carrier rejected its shipping label, every time, until
the label code is fixed. Opens the workflows list.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-label-rejected
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      dataset: "a quiet day"
      order: $ID
      outcome: "label-rejected"
    assert:
      - expr: '.status == "completed"'
        check: the fixture created a namespace and the order failed on its label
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
