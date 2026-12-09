---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves the room \"{room}\" to the top of the Overview"
---

# Business Action: Move a room to the top

Settings > Areas > Reorder (the Overview follows that order): drags the room by its grip above the first room on no floor, then saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-move-room-to-top
operations:
  - call:
      surface: web
      module: overview
      verb: moveRoomToTop
    body:
      room: $ROOM
    assert:
      - expr: '.data.firstInDialog == true'
        check: the room sits first in the order before saving
```
