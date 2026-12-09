---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves \"{item}\" above \"{other}\" in the sidebar"
---

# Business Action: Move a sidebar item above another

Profile > Appearance > Edit sidebar: drags the item by its grip above the other, then saves. The order is kept with the account.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: sidebar-move-above
operations:
  - call:
      surface: web
      module: sidebar
      verb: moveAbove
    body:
      item: $ITEM
      other: $OTHER
    assert:
      - expr: '.data.above == true'
        check: the editor shows the item above the other before saving
      - expr: '.data.saved == true'
        check: the new order was saved
```
