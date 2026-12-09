---
doc-audience: human
status: validated
aliases:
  verification:
    - "\"{item}\" should be on the shopping list and counted as open"
---

# Verification: The item was added

The item was added. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-item-added
operations:
  - call:
      surface: web
      module: voice-presence
      verb: itemOnShoppingList
    body:
      item: $ITEM
      change: up
    assert:
      - expr: '.data.listed == true'
        check: the item is on the list
      - expr: '.data.completed == false'
        check: the item is still open
      - expr: '.data.countRight == true'
        check: the open count rose by one
```
