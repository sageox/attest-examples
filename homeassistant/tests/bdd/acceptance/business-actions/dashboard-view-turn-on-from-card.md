---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the \"{light}\" from its card"
---

# Business Action: Turn a light on from its card

The round button in the middle of the light card.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-view-turn-on-from-card
operations:
  - call:
      surface: web
      module: dashboard-view
      verb: toggleLightCard
    body:
      light: $LIGHT
    assert:
      - expr: '.data.pressed == true'
        check: the light card's button could be pressed
```
