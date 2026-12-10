---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device_name}\" in the area \"{area_name}\" in the devices list"
---

# Verification: The Devices list shows the area

A fresh load of Settings > Devices shows the device with its area.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-device-in-area-in-list
operations:
  - call:
      surface: web
      module: areas
      verb: deviceInAreaListed
    body:
      device: $DEVICE_NAME
      area: $AREA_NAME
    assert:
      - expr: '.data.matches == true'
        check: the devices list shows the device in its area
```
