---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} taps the icon of the tile for \"{light}\""
---

# Business Action: dashboard-docs-tap-icon

The circular icon of the tile.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-tap-icon
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: tapTileIcon
    body:
      light: $LIGHT
    assert:
      - expr: '.data.pressed == true'
        check: the icon could be pressed
```
