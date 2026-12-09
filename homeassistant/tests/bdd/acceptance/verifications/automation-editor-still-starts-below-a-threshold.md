---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see, after reopening the automation, that it still starts when the \"{sensor}\" drops below {threshold}"
---

# Verification: The threshold is still shown after reopening

Reopens the automation and its temperature trigger: the sensor and the Below value are shown as saved. frontend#53256 showed a saved 0 as an empty field.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-still-starts-below-a-threshold
operations:
  - call:
      surface: web
      module: automations
      verb: belowShown
    body:
      sensor: $SENSOR
      below: $THRESHOLD
    assert:
      - expr: '.data.sensorShown == true'
        check: the trigger still watches the sensor
      - expr: '.data.belowMatches == true'
        check: the threshold shows as saved, not empty
```
