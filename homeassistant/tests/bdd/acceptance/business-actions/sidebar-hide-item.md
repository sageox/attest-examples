---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} hides \"{item}\" from the sidebar"
---

# Business Action: Hide a sidebar item

Profile > Appearance > Edit sidebar: presses the item's Hide button, then saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: sidebar-hide-item
operations:
  - call:
      surface: web
      module: sidebar
      verb: hideItem
    body:
      item: $ITEM
    assert:
      - expr: '.data.saved == true'
        check: the hidden item was saved
```
