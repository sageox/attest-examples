---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a dashboard named \"{title}\" with tile cards for the light \"{light}\", the window \"{cover}\" and the media player \"{player}\""
---

# Business Action: Has a dashboard with tile cards and their controls

Makes the dashboard (with a random tag) and fills it in the Raw configuration editor: a tile per device, each with its controls (the light's brightness, color and effect, the window's open and close, the player's source), then opens it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-cards-with-tile-controls
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: dashboardWithTileControls
    body:
      title: $TITLE
      light: $LIGHT
      cover: $COVER
      player: $PLAYER
    assert:
      - expr: '.data.ready == true'
        check: the dashboard holds the three tiles
```
