---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a card by searching for the light \"{entity}\""
---

# Business Action: Add a card by searching for the device

Add card opens on the home's devices (2026.6); search for the light and pick it to see the cards that fit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-search-cards-for-light
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: searchCardsForDevice
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.searched == true'
        check: the light could be found and picked
```
