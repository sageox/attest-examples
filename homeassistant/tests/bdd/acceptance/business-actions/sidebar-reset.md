---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the sidebar back to its defaults"
---

# Business Action: Put the sidebar back to its defaults

Profile > Appearance > Edit sidebar: the editor's menu > Reset to defaults, then saves, leaving the account as the scenario found it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: sidebar-reset
operations:
  - call:
      surface: web
      module: sidebar
      verb: resetSidebar
    assert:
      - expr: '.data.reset == true'
        check: the sidebar was reset to its defaults
```
