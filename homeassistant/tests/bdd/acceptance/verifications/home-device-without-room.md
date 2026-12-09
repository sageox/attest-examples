---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device}\" among the devices without a room"
---

# Verification: The device is among those without a room

Reads the Devices page of the Overview (opening it first when another page is showing) for a heading with the device name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-device-without-room
operations:
  - call:
      surface: web
      module: overview
      verb: amongDevicesWithoutRoom
    body:
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: the device that is in no room is listed where people look for such devices
```
