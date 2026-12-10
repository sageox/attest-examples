---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the \"{cover}\" from its tile"
---

# Business Action: Open a window from its tile

Presses Open on the window's tile.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-open-cover-from-tile
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: openCoverFromTile
    body:
      cover: $COVER
    assert:
      - expr: '.data.pressed == true'
        check: Open was pressed
```
