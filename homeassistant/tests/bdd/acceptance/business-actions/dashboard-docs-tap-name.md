---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} taps the name of the tile for \"{light}\""
---

# Business Action: dashboard-docs-tap-name

The text part of the tile, away from its icon.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-tap-name
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: tapTileBody
    body:
      light: $LIGHT
    assert:
      - expr: '.data.pressed == true'
        check: the tile could be pressed
```
