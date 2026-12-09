---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the \"{entity}\" to it by picking the light and then the \"{card}\" card it suggests"
---

# Business Action: Add a card by picking the device

The card picker introduced in 2026.6: Add card opens on the home's entities,
and picking one shows live previews of cards that fit it. Choosing a preview
puts that card on the dashboard, then the owner leaves edit mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-add-a-card-by-picking-the-device
operations:
  - call:
      surface: web
      module: dashboards
      verb: addEntityCard
    body:
      entity: $ENTITY
      card: $CARD
    assert:
      - expr: '.data.added == true'
        check: the suggested card was added to the dashboard
```
