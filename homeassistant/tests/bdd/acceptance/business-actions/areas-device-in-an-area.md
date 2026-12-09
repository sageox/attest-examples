---
doc-audience: human
status: validated
aliases:
  fast:
    - "the device \"{device_name}\" is in the area \"{area_name}\""
---

# Business Action: A device in an area

A built-in area (Kitchen, Bedroom, Living Room) is used as it is; any other name becomes a new area of the scenario's own (per-run tag). The device is put in it from its own settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: areas-device-in-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: devicesInArea
    body:
      first: $DEVICE_NAME
      area: $AREA_NAME
    assert:
      - expr: '.data.ready == true'
        check: the device is in the area
```
