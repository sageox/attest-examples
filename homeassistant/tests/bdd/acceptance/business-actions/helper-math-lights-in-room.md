---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the Bed Light, Ceiling Lights and Kitchen Lights in a new room \"{room}\", all off"
---

# Business Action: lights in room

Their devices moved into a new area; undone at the end.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-lights-in-room
operations:
  - call:
      surface: web
      module: helper-math
      verb: haveLightsInRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.ready == true'
        check: "the lights were not all off in the room"
```
