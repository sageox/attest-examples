---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s sidebar is in its default order"
---

# Business Action: The sidebar starts at its defaults

Puts the person's sidebar back to its defaults first (the editor's Reset to defaults), in case an earlier run left it changed.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: sidebar-starts-at-defaults
operations:
  - call:
      surface: web
      module: sidebar
      verb: resetSidebar
    assert:
      - expr: '.data.reset == true'
        check: the sidebar starts at its defaults
```
