---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the view \"{from}\" to \"{to}\""
---

# Business Action: Rename a view

Edit view on the dashboard, a new title, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-rename-view
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: renameView
    body:
      from: $FROM
      to: $TO
    assert:
      - expr: '.data.renamed == true'
        check: the view shows its new name
```
