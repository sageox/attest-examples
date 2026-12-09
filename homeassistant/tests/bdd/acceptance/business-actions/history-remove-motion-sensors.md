---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the motion sensors \"{first}\" and \"{second}\" again"
---

# Business Action: Remove the motion sensors this run made

Each Template binary sensor is deleted from its own settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-remove-motion-sensors
operations:
  - call:
      surface: web
      module: history
      verb: removeMotionSensors
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.removed == true'
        check: both motion sensors are gone
```
