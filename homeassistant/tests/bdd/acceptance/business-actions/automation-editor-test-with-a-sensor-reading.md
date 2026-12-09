---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tests the automation by making the \"{sensor}\" report {value} degrees"
---

# Business Action: Try the automation with a sensor reading

Settings > Tools > States: sets the sensor's reported value, the way an owner tries out an automation that waits for a reading.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-test-with-a-sensor-reading
operations:
  - call:
      surface: web
      module: automations
      verb: reportSensorValue
    body:
      sensor: $SENSOR
      value: $VALUE
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant reports the new reading
```
