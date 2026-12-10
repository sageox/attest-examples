---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entity ID of the device \"{device_name}\" changed to follow the chosen format"
---

# Verification: The ID follows the format

The device's sensor, as Home Assistant reports it and as the entities list shows it: its ID is the area, then the device, then the sensor.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: entity-id-format-id-follows
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: idFollows
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.follows == true'
        check: the entity ID now starts with the area name
      - expr: '.data.listed == true'
        check: the entities list shows the new ID
```
