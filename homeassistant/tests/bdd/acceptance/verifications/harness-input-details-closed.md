---
doc-audience: human
status: validated
aliases:
  verification:
    - "the details should be closed after Escape"
---

# Verification: Escape closed the details

No details dialog is showing any more.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-details-closed
operations:
  - call:
      surface: web
      module: harness-input
      verb: detailsClosed
    assert:
      - expr: '.data.closed == true'
        check: Escape closed the details dialog
```
