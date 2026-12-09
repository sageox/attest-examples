---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{player}\" should be playing from \"{source}\" in Home Assistant"
---

# Verification: The player plays from the source

Reads the media player in Home Assistant: its source is the one picked.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-player-source
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: playerSource
    body:
      player: $PLAYER
      source: $SOURCE
    assert:
      - expr: '.data.playing == true'
        check: the player switched to the source picked on its tile
```
