---
doc-audience: human
status: validated
aliases:
  verification:
    - "the sidebar should sit beside the page again"
---

# Verification: The sidebar beside the page

Home Assistant's wide layout: the sidebar docked beside the page, no menu
button.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-sidebar-beside
operations:
  - call:
      surface: web
      module: harness-input
      verb: sidebarBeside
    assert:
      - expr: '.data.beside == true'
        check: the sidebar is back beside the page on a wide screen
```
