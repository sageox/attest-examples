---
doc-audience: human
status: validated
aliases:
  fast:
    - "the device \"{device_name}\" is in the area \"{area_name}\" with an entity ID that does not follow that choice"
---

# Business Action: A device whose IDs predate its area

An MQTT device announces a temperature sensor before it has a room, so its ID has no area; then it is put in the area (a fresh area of this run's own). Both names carry a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: entity-id-format-device-out-of-line
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: deviceOutOfLine
    body:
      device: $DEVICE_NAME
      area: $AREA_NAME
    assert:
      - expr: '.data.inArea == true'
        check: the device is in the area
      - expr: '.data.outOfLine == true'
        check: its entity ID does not start with the area
```
