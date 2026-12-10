---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses the room \"{room}\" from the lights summary"
---

# Business Action: Choose a room from the Lights summary

Opens the Lights summary and presses the room's heading on the Lights page.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-room-from-lights
operations:
  - call:
      surface: web
      module: overview
      verb: roomFromLights
    body:
      room: $ROOM
    assert:
      - expr: '.data.room != ""'
        check: the room was chosen
```
