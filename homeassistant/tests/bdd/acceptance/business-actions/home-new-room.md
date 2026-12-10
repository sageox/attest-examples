---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a new room \"{room}\" on the Overview"
---

# Business Action: Has a new room

Settings > Areas: makes the room, tagged per run since the instance is shared. A new room starts at the end of the order.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: home-new-room
operations:
  - call:
      surface: web
      module: overview
      verb: roomExists
    body:
      room: $ROOM
    assert:
      - expr: '.data.created == true'
        check: the room exists
```
