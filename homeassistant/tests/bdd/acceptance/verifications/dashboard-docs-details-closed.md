---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see no details open"
---

# Verification: dashboard-docs-details-closed

No details dialog is open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-details-closed
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: detailsAre
    body:
      open: false
    assert:
      - expr: '.data.matches == true'
        check: no details opened
```
