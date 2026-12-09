---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the view \"{view}\""
---

# Business Action: Delete a view

Edit view, Delete view, confirm.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-delete-view
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: deleteView
    body:
      view: $VIEW
    assert:
      - expr: '.data.deleted == true'
        check: the view left the dashboard
```
