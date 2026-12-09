---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the light in the room \"{room}\" like the switch"
---

# Verification: The light is in the room

The light made from the switch, in the entities list's Area column and in Home Assistant's registry: the switch's room.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-light-in-room
operations:
  - call:
      surface: web
      module: helpers
      verb: lightInRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.inRoom == true'
        check: the light sits in the same room as the switch
```
