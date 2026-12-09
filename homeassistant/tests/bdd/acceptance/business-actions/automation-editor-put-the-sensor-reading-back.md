---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the \"{sensor}\" back to the reading it had before testing the automation"
---

# Business Action: Put the sensor reading back

Settings > Tools > States again: sets the sensor back to the reading it
reported before this scenario tested the automation with it, and checks Home
Assistant reports that reading. Other scenarios sharing this Home Assistant
read the same sensor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-put-the-sensor-reading-back
operations:
  - call:
      surface: web
      module: automations
      verb: restoreSensorValue
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.restored == true'
        check: Home Assistant reports the sensor's earlier reading again, so no other scenario sees the test value
```
