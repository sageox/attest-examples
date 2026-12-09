---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the lights in the room \"{room}\""
---

# Verification: The room's lights

Reads the tiles on the room's page: the light put in the room is among them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-lights-of-room
operations:
  - call:
      surface: web
      module: overview
      verb: lightsOfRoomShown
    body:
      room: $ROOM
    assert:
      - expr: '.data.shown == true'
        check: the room's light is shown where the person chose to go
```
