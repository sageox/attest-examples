---
doc-audience: human
status: validated
aliases:
  fast:
    - "the media player \"{player}\" is playing"
---

# Business Action: The media player is playing

Makes sure the player starts out playing: if an earlier run left it paused, presses its Play button on the Media players page.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: home-player-is-playing
operations:
  - call:
      surface: web
      module: overview
      verb: ensurePlaying
    body:
      player: $PLAYER
    assert:
      - expr: '.data.playing == true'
        check: the media player is playing before the scenario goes on
```
