---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{entity}\" should stay the way {persona} switched it after a reload"
---

# Verification: The light stays the way the card switched it

Reloads the dashboard and reads the light on its card: the state the card's
switch produced must be the state Home Assistant now reports.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-card-state-holds
operations:
  - call:
      surface: web
      module: dashboards
      verb: cardStateAfterReload
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.held == true'
        check: the card's switch really changed the light in Home Assistant
```
