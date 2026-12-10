---
doc-audience: human
status: validated
aliases:
  verification:
    - "the sidebar should be folded away behind the menu button"
---

# Verification: The sidebar folded away

Home Assistant's narrow layout: the sidebar hidden in a drawer, a menu button
in the toolbar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-sidebar-folded
operations:
  - call:
      surface: web
      module: harness-input
      verb: sidebarFolded
    assert:
      - expr: '.data.folded == true'
        check: the sidebar makes room for the page on a phone
```
