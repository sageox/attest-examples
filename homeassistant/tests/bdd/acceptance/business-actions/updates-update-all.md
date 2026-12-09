---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses Update all on that card"
---

# Business Action: Update all on the card

The card's Update all button; then watches until nothing on the card is installing, noting whether any dialog asked anything.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-update-all
operations:
  - call:
      surface: web
      module: updates
      verb: updateAll
    assert:
      - expr: '.data.pressed == true'
        check: Update all was pressed
```
