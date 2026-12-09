---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" open for editing"
---

# Business Action: A dashboard open for editing

Creates the named dashboard from scratch (with a random tag, since the instance is shared), opens it and starts editing it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-open-for-editing
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: dashboardOpenForEditing
    body:
      title: $TITLE
    assert:
      - expr: '.data.editing == true'
        check: the new dashboard is open in edit mode
    exports:
      DASHBOARD_PATH: .data.path
      DASHBOARD_TITLE: .data.title
```
