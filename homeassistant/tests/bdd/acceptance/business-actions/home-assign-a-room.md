---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the device \"{device}\" in the room \"{room}\" from the Devices page"
---

# Business Action: Put a device in a room from the Devices page

Presses the device's "Assign area" button on the Devices page, picks the room and presses Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-assign-a-room
operations:
  - call:
      surface: web
      module: overview
      verb: assignRoom
    body:
      device: $DEVICE
      room: $ROOM
    assert:
      - expr: '.data.assigned == true'
        check: Home Assistant has the device in the room
```
