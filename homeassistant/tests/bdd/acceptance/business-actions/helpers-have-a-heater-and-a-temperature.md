---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a template switch named \"{heater}\" and a template temperature sensor named \"{sensor}\" that reads {value}"
---

# Business Action: Have a template switch and a template temperature sensor

Two helpers of this run's own: a template switch to heat with, and a template sensor (device class Temperature, in degrees Celsius) that always reads the value.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-heater-and-a-temperature
operations:
  - call:
      surface: web
      module: helpers
      verb: haveSwitch
    body:
      helper: $HEATER
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the switch
  - call:
      surface: web
      module: helpers
      verb: haveTemperature
    body:
      helper: $SENSOR
      value: $VALUE
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the temperature sensor
```
