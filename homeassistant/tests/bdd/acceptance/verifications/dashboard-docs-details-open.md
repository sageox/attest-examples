---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the details of the light open"
---

# Verification: dashboard-docs-details-open

The details dialog is open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-details-open
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: detailsAre
    body:
      open: true
    assert:
      - expr: '.data.matches == true'
        check: the details opened
```
