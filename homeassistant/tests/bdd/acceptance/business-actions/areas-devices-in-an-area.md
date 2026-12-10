---
doc-audience: human
status: validated
aliases:
  fast:
    - "the devices \"{first_device}\" and \"{second_device}\" are in the area \"{area_name}\""
---

# Business Action: Devices in an area

A built-in area (Kitchen, Bedroom, Living Room) is used as it is; any other name becomes a new area of the scenario's own (per-run tag). Each named device is put in it from its own settings.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: areas-devices-in-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: devicesInArea
    body:
      first: $FIRST_DEVICE
      second: $SECOND_DEVICE
      area: $AREA_NAME
    assert:
      - expr: '.data.ready == true'
        check: the devices are in the area
```
