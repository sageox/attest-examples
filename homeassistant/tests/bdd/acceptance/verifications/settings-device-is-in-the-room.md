---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device listed in the room, the room on the device, and the device's controls in the room too"
---

# Verification: The device is in the room

After fresh page loads, the room's page lists the device, the device's page
names the room, and the device's entities (its controls and readings) are in
the room as well, because entities follow their device's room unless given
their own.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-device-is-in-the-room
operations:
  - call:
      surface: web
      module: settings
      verb: deviceInArea
    assert:
      - expr: '.data.roomListsDevice == true'
        check: the room lists the device the owner moved into it
      - expr: '.data.deviceShowsRoom == true'
        check: the device page names its new room
      - expr: '.data.controlsInRoom == true'
        check: the device's controls moved into the room with it
```
