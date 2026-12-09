---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets the thermostat \"{thermostat}\" to {degrees} degrees from its details"
---

# Business Action: Set a thermostat from its details

Presses the thermostat's + or - in its details until the target it shows is the one asked for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-set-thermostat-from-details
operations:
  - call:
      surface: web
      module: more-info
      verb: setTargetFromDetails
    body:
      device: $THERMOSTAT
      degrees: $DEGREES
    assert:
      - expr: '.data.matches == true'
        check: the thermostat shows the target asked for
```
