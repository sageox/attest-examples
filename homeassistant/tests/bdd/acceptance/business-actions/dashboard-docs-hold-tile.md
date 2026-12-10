---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} presses and holds the tile for \"{light}\""
---

# Business Action: dashboard-docs-hold-tile

Presses the text part of the tile and keeps still past the hold time.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-hold-tile
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: holdTileBody
    body:
      light: $LIGHT
    assert:
      - expr: '.data.pressed == true'
        check: the tile could be held
```
