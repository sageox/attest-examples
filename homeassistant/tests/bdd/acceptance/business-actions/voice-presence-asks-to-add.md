---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan asks Assist to add \"{item}\" to the shopping list"
---

# Business Action: Ask Assist to add to the shopping list

Ask Assist to add to the shopping list. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-asks-to-add
operations:
  - call:
      surface: web
      module: voice-presence
      verb: asksToAddToList
    body:
      item: $ITEM
    assert:
      - expr: '.data.answered == true'
        check: Assist answered
      - expr: '.data.refused == false'
        check: Assist did not refuse
```
