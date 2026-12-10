---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the device \"{device_name}\" in the area \"{area_name}\""
---

# Business Action: Put a device in an area

Opens the device, picks the area in its settings, and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: areas-put-a-device-in-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: putDevice
    body:
      device: $DEVICE_NAME
      area: $AREA_NAME
    assert:
      - expr: '.data.moved == true'
        check: the device page names its area
```
