---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s store has a paid order \"{id}\" waiting for the carrier"
---

# Business Action: A paid order waiting for the carrier

A fresh namespace holding a quiet day (one order shipped, one waiting for
approval) and one more order that reserved its stock, charged the card, and
now waits for the carrier. Returns once the payment processor has taken the
charge, and opens the workflows list.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-paid-order
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      dataset: "a quiet day"
      order: $ID
      outcome: "awaits-pickup"
    assert:
      - expr: '.status == "completed"'
        check: the fixture created a namespace and the order charged its card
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
