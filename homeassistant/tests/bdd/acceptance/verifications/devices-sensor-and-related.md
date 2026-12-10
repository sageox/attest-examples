---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the sensor \"{sensor}\" and the automation \"{automation_name}\" on the device's page"
---

# Verification: The device's sensors and related items

Reads the open device page: the sensor in its Sensors card, and the automation that uses the sensor in its Related card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-sensor-and-related
operations:
  - call:
      surface: web
      module: devices
      verb: sensorAndRelated
    body:
      sensor: $SENSOR
      automation: $AUTOMATION_NAME
    assert:
      - expr: '.data.sensorShown == true'
        check: the device page lists the sensor
      - expr: '.data.relatedShown == true'
        check: the device page lists the automation that uses it
```
