---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona}'s customer gets their money back for \"{id}\""
---

# Verification: The customer was refunded

Asks the store's payment processor, through the fixture and not the Web UI,
what it took for the order: one charge, then one refund. A terminate, or a
cancel the workflow never heard, leaves the charge standing.

**Fails when:** no refund was made, or the card was charged more than once.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: payments-refunded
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
      - expr: '.data.refunds == "1"'
        check: the payment processor to have refunded it once
```
