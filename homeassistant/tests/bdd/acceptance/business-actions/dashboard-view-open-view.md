---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the view \"{view}\" of the dashboard \"{title}\""
---

# Business Action: Open a view

Opens the dashboard and presses the view's tab.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-open-view
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: openView
    body:
      title: $TITLE
      view: $VIEW
    assert:
      - expr: '.data.shown == true'
        check: the view opened
```
