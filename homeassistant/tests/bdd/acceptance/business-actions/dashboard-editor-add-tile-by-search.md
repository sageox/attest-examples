---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a tile card for the light \"{entity}\" to the dashboard \"{title}\" by searching for its name"
---

# Business Action: Add a tile card by searching for the light

Add card > By card > Tile, then the tile's entity picker: types the start of the light's name and picks the light from the list, then saves the card. On an empty dashboard a manual section is created first to hold it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-add-tile-by-search
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: addTileBySearch
    body:
      entity: $ENTITY
      title: $TITLE
    assert:
      - expr: '.data.chosen == true'
        check: the tile card shows the light that was picked, not another one
```
