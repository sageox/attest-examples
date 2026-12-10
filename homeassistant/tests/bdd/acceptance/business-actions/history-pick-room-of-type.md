---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the room \"{room}\" as the source of History and filters it to the type \"{type}\""
---

# Business Action: Narrow History to a room and a type

The sources pane: Add target > Areas > the room; then Type > search the type > tick it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-pick-room-of-type
operations:
  - call:
      surface: web
      module: history
      verb: pickRoomOfType
    body:
      room: $ROOM
      type: $TYPE
    assert:
      - expr: '.data.picked == true'
        check: History is narrowed to the room and the type
```
