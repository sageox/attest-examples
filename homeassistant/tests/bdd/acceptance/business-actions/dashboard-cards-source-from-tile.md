---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the source \"{source}\" for the \"{player}\" on its tile"
---

# Business Action: Pick a source on a media player tile

Opens the source list on the player's tile and picks the source.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-source-from-tile
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: sourceFromTile
    body:
      player: $PLAYER
      source: $SOURCE
    assert:
      - expr: '.data.picked == true'
        check: the source was picked
```
