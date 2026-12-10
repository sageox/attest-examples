---
doc-audience: human
status: validated
aliases:
  fast:
    - "the \"{floor}\" has a room \"{room}\" holding the light \"{light}\""
---

# Business Action: A floor with a room holding a light

Settings > Areas: makes the floor and a room on it (both tagged per run, since the instance is shared), then puts the demo light in the room from its page in Settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: dashboard-editor-floor-with-room-and-light
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: floorWithRoomAndLight
    body:
      floor: $FLOOR
      room: $ROOM
      light: $LIGHT
    assert:
      - expr: '.data.placed == true'
        check: the light is in the room on the floor
```
