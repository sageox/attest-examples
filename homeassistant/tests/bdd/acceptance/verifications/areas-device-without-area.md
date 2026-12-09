---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the device \"{device_name}\" in the devices list, without an area"
---

# Verification: The device stays, without an area

A fresh load of Settings > Devices still lists the device, with no area: deleting a room never deletes what was in it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-device-without-area
operations:
  - call:
      surface: web
      module: areas
      verb: deviceWithoutArea
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.listed == true'
        check: the device is still there
      - expr: '.data.noArea == true'
        check: the device no longer has an area
```
