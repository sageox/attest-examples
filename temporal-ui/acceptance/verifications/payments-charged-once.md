---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona}'s customer is charged once for \"{id}\", not twice"
---

# Verification: The customer was charged once

Asks the store's payment processor, through the fixture and not the Web UI,
how many times it charged the card for the order. A reset to a point before
the payment runs the charge again; Temporal's history alone would not show
it, since the new run replaces the old.

**Fails when:** the card was charged twice, or never, or refunded.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: payments-charged-once
operations:
  - call:
      surface: web
      module: page
      verb: recorded
    body:
      id: $ID
    assert:
      - expr: '.status == "completed"'
        check: the fixture answered for the order
      - expr: '.data.charges == "1"'
        check: the payment processor to have charged the card once
      - expr: '.data.refunds == "0"'
        check: the payment processor to have refunded it never
```
