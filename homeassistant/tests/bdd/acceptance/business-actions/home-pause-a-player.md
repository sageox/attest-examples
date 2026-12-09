---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} pauses the \"{player}\" on the Media players page"
---

# Business Action: Pause a media player on the Media players page

Presses Pause on the player's card on the Media players page the Overview summary opened.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-pause-a-player
operations:
  - call:
      surface: web
      module: overview
      verb: pausePlayer
    body:
      player: $PLAYER
    assert:
      - expr: '.data.pressed == true'
        check: the Pause button was pressed
```
