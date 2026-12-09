---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches off the lights in the room \"{room}\""
---

# Business Action: Switch off every light in a room

Uses the room's own switch on the Lights dashboard (the power tile under the
room's heading), then waits until every light in that room reads Off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: light-switch-off-a-room
operations:
  - call:
      surface: web
      module: light
      verb: switchOffRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.allOff == true'
        check: every light in the room reads Off after the room's switch was pressed
```
