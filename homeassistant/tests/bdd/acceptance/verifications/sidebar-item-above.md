---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{item}\" above \"{other}\" in the sidebar"
---

# Verification: One sidebar item above another

Opens Home Assistant afresh and reads the order of the sidebar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-item-above
operations:
  - call:
      surface: web
      module: sidebar
      verb: itemAbove
    body:
      item: $ITEM
      other: $OTHER
    assert:
      - expr: '.data.above == true'
        check: the sidebar shows the items in the order the person chose
```
