---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should no longer see the device \"{device}\" among the devices without a room"
---

# Verification: The device left the list of devices without a room

Reads the Devices page as it is showing: the page follows the change live, so the device should leave it without a reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-device-left-the-list
operations:
  - call:
      surface: web
      module: overview
      verb: amongDevicesWithoutRoom
    body:
      device: $DEVICE
      expect: false
    assert:
      - expr: '.data.listed == false'
        check: a device that now has a room is no longer offered as one without
```
