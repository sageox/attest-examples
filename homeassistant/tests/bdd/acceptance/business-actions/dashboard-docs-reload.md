---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reloads the dashboard"
---

# Business Action: dashboard-docs-reload

A real browser reload of the dashboard that is open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-reload
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: reload
    assert:
      - expr: '.data.reloaded == true'
        check: the dashboard reloaded
```
