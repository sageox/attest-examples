---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be offered a way to edit the dashboard \"{title}\""
---

# Verification: No way to edit the dashboard

No pencil and no Edit dashboard entry in the dashboard's menu.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-editor-no-way-to-edit
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: editOffered
    assert:
      - expr: '.data.pencil == false'
        check: there is no pencil to edit the dashboard
      - expr: '.data.menuEdit == false'
        check: the menu offers no way to edit it either
```
