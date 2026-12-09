---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} closes the details"
---

# Business Action: dashboard-docs-close-details

Escape closes the details dialog.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-close-details
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: closeDetails
    assert:
      - expr: '.data.closed == true'
        check: the details closed
```
