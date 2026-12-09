---
doc-audience: human
status: validated
aliases:
  verification:
    - "\"{item}\" should be ticked off and no longer counted as open"
---

# Verification: The item is ticked off

The item is ticked off. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-item-ticked
operations:
  - call:
      surface: web
      module: voice-presence
      verb: itemOnShoppingList
    body:
      item: $ITEM
      change: down
    assert:
      - expr: '.data.completed == true'
        check: the item is ticked off
      - expr: '.data.countRight == true'
        check: the open count is back where it was
```
