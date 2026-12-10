---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks a {color} color for the \"{light}\" on its tile"
---

# Business Action: Pick a color on a light tile

Drags along the color strip on the light's tile to the hue of the color.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-color-from-tile
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: colorFromTile
    body:
      light: $LIGHT
      color: $COLOR
    assert:
      - expr: '.data.value != null'
        check: the color strip took a hue
```
