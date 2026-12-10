---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan ticks off \"{item}\" on the shopping list"
---

# Business Action: Tick off the item on the shopping list

Tick off the item on the shopping list. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-ticks-off
operations:
  - call:
      surface: web
      module: voice-presence
      verb: ticksOffOnShoppingList
    body:
      item: $ITEM
    assert:
      - expr: '.data.completed == true'
        check: the item moved under Completed
```
