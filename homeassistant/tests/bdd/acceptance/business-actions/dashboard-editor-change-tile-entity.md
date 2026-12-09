---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} edits the tile card \"{from}\" to show the light \"{to}\" instead"
---

# Business Action: Change which light a tile shows

Opens the tile in the card editor, opens its entity picker, searches for the other light and picks it. home-assistant/frontend#55511 lost that pick in 2026.11.0b2.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-change-tile-entity
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: changeTileEntity
    body:
      from: $FROM
      to: $TO
    assert:
      - expr: '.data.changed == true'
        check: the card editor took the new light
```
