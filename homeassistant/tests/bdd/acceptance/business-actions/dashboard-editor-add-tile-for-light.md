---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a tile card for the light \"{entity}\" to the dashboard \"{title}\""
---

# Business Action: Add a tile card for a light

Add card, search for the light, choose the plain tile.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-add-tile-for-light
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: addTileFor
    body:
      entity: $ENTITY
      title: $TITLE
    assert:
      - expr: '.data.added == true'
        check: the tile was added to the dashboard
```
