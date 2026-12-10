---
doc-audience: human
status: validated
aliases:
  verification:
    - "the MQTT device \"{device}\" should still have both entities after the restart"
---

# Verification: The MQTT device keeps its entities

The device's page, opened from the devices list after the restart, still lists both entities it announced.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-device-entities-kept
operations:
  - call:
      surface: web
      module: mqtt
      verb: bothEntitiesKept
    body:
      device: $DEVICE
    assert:
      - expr: '.data.opened == true'
        check: the device's page opened
      - expr: '.data.both == true'
        check: both entities are still on the device
```
