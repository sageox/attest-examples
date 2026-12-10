---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on everything in the room \"{room}\""
---

# Business Action: turn on room

light.turn_on targeted at the area, as an automation targeting a room does.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-turn-on-room
operations:
  - call:
      surface: web
      module: helper-math
      verb: turnOnTheRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.asked == true'
        check: "the action was not sent"
```
