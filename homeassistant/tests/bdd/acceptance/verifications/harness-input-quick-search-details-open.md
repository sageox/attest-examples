---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the details of the highlighted quick search result"
---

# Verification: Enter opened the highlighted result

The details dialog that opens names the entity the arrow key highlighted, not
the top match.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-quick-search-details-open
operations:
  - call:
      surface: web
      module: harness-input
      verb: quickSearchDetailsOpen
    assert:
      - expr: '.data.opened == true'
        check: Enter opened the details of the result the person chose with the arrow key
```
