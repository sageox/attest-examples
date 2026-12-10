---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entities \"{first}\" and \"{second}\" on the MQTT device \"{device}\""
---

# Verification: The MQTT device's entities

The device's page, opened from the devices list, lists both entities.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-device-entities
operations:
  - call:
      surface: web
      module: mqtt
      verb: entitiesOnDevice
    body:
      device: $DEVICE
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.opened == true'
        check: the device's page opened
      - expr: '.data.firstShown == true'
        check: the first entity is on the device
      - expr: '.data.secondShown == true'
        check: the second entity is on the device
```
