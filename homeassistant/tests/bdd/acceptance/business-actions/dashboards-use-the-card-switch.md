---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} flips the \"{entity}\" with the switch on that card"
---

# Business Action: Use the card's switch

Presses the on/off switch on the dashboard card and waits for the light to
show the opposite state. Which way it goes depends on how the light started,
so the result reports both.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-use-the-card-switch
operations:
  - call:
      surface: web
      module: dashboards
      verb: flipFromCard
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.changed == true'
        check: the card's switch changed the light
```
