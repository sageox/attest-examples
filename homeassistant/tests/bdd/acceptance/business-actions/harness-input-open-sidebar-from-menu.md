---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the sidebar with the menu button"
---

# Business Action: Open the sidebar from the menu button

Presses the menu button in the toolbar.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-open-sidebar-from-menu
operations:
  - call:
      surface: web
      module: harness-input
      verb: openSidebarFromMenu
    assert:
      - expr: '.data.pressed == true'
        check: the menu button was pressed
```
