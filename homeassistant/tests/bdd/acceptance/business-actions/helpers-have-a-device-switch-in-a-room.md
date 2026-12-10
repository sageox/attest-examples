---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a switch on a device of its own in the room \"{room}\""
---

# Business Action: A switch on its own device, in a room

An MQTT plug announces a switch, suggesting its room (a fresh area of this run): Home Assistant puts the plug in that room. Not kept by the broker. Names carry a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-device-switch-in-a-room
operations:
  - call:
      surface: web
      module: helpers
      verb: haveDeviceSwitchInRoom
    body:
      room: $ROOM
    assert:
      - expr: '.data.inRoom == true'
        check: the switch's device is in the room
```
