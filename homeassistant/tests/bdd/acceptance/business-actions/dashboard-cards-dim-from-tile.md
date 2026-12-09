---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} dims the \"{light}\" to {percent} percent from its tile"
---

# Business Action: Dim a light from its tile

Drags the brightness slider on the light's tile to the percent.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-dim-from-tile
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: dimFromTile
    body:
      light: $LIGHT
      percent: $PERCENT
    assert:
      - expr: '.data.reached == true'
        check: the slider settled on the brightness asked for
```
