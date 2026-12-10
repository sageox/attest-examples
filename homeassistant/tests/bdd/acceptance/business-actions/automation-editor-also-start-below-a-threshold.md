---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the automation also start when the \"{sensor}\" drops below {threshold}"
---

# Business Action: Also start the automation when a sensor drops below a value

Adds "Numeric state crossed threshold" on the sensor with a fixed Below value.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-also-start-below-a-threshold
operations:
  - call:
      surface: web
      module: automations
      verb: addBelowTrigger
    body:
      sensor: $SENSOR
      below: $THRESHOLD
    assert:
      - expr: '.data.belowTyped == true'
        check: the threshold was entered
```
