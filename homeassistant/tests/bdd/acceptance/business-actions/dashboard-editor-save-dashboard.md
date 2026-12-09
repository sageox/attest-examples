---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the dashboard"
---

# Business Action: Save the dashboard

Done: leaves edit mode. A dashboard Home Assistant stores saves each change as it is made; Done is how a person finishes.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-save-dashboard
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: saveDashboard
    assert:
      - expr: '.data.saved == true'
        check: the dashboard left edit mode
```
