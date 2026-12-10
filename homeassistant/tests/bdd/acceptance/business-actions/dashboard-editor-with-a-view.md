---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with a view \"{view}\""
---

# Business Action: A dashboard with one empty view

Creates the dashboard with one empty view.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-a-view
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      views:
        - $VIEW
    assert:
      - expr: '.data.ready == true'
        check: the dashboard has the view
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
