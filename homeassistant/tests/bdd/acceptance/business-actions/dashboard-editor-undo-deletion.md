---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} undoes the deletion"
---

# Business Action: Undo

The editor's undo button (2025.12).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-undo-deletion
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: undo
    assert:
      - expr: '.data.pressed == true'
        check: undo could be pressed
```
