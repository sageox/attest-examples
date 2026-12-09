---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the effect \"{effect}\" for the \"{light}\" on its tile"
---

# Business Action: Pick a light effect on its tile

Opens the effect list on the light's tile and picks the effect.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-effect-from-tile
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: effectFromTile
    body:
      light: $LIGHT
      effect: $EFFECT
    assert:
      - expr: '.data.picked == true'
        check: the effect was picked
```
