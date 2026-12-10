---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has an automation named \"{automation}\" that runs when \"{item}\" is added to the shopping list"
---

# Business Action: An automation on shopping list additions

An automation on shopping list additions. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-shopping-watcher
operations:
  - call:
      surface: web
      module: voice-presence
      verb: shoppingListWatcher
    body:
      automation: $AUTOMATION
      item: $ITEM
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
```
