---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a map card showing the person \"{person}\" and the zone \"{zone}\" to the dashboard \"{title}\""
---

# Business Action: Add a map card

Add card > By card > Map, lists the person and the zone in the card's code view,
saves the card and leaves edit mode.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-add-map-card
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: addMapCard
    body:
      person: $PERSON
      zone: $ZONE
    assert:
      - expr: '.data.added == true'
        check: the map card was saved to the dashboard
```
