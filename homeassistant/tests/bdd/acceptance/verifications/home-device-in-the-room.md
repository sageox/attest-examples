---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device}\" in the room \"{room}\" on the Overview"
---

# Verification: The device is on the room's page

Opens the room from its card on the Overview and looks for the device's tile there.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-device-in-the-room
operations:
  - call:
      surface: web
      module: overview
      verb: deviceInRoomOnOverview
    body:
      device: $DEVICE
      room: $ROOM
    assert:
      - expr: '.data.shown == true'
        check: the device shows up in its new room on the Overview
```
