---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with the view \"{view}\" and a section headed \"{heading}\""
---

# Business Action: A dashboard with a view and a section heading

Creates the dashboard with one view whose section starts with the heading.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-with-view-and-heading
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardWithCards
    body:
      title: $TITLE
      views:
        - $VIEW
      heading: $HEADING
    assert:
      - expr: '.data.ready == true'
        check: the dashboard has its view and heading
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
