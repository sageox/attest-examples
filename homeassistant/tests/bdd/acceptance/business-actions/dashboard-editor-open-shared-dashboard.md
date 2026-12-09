---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the dashboard \"{title}\""
---

# Business Action: Open a dashboard

Opens the dashboard at the address its owner made it under (handed over by the step that made it).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-open-shared-dashboard
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: openSharedDashboard
    body:
      path: $DASHBOARD_PATH
      title: $DASHBOARD_TITLE
    assert:
      - expr: '.data.opened == true'
        check: the dashboard opened
```
