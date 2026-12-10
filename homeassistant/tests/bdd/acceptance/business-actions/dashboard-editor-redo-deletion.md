---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} redoes the deletion"
---

# Business Action: Redo

The editor's redo button (2025.12).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-redo-deletion
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: redo
    assert:
      - expr: '.data.pressed == true'
        check: redo could be pressed
```
