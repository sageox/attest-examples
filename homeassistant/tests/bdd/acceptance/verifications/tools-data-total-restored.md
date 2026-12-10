---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the total of \"{statistic}\" back to what it was"
---

# Verification: The total back to what it was

Adjust sum shows that hour's change as it was before the scenario.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-total-restored
operations:
  - call:
      surface: web
      module: tools-data
      verb: totalRestored
    body:
      statistic: $STATISTIC
    assert:
      - expr: '.data.restored == true'
        check: the total is back to what it was
```
