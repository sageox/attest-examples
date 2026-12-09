---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a generic thermostat helper named \"{helper}\" that switches the \"{heater}\" based on the \"{sensor}\""
---

# Business Action: Create a generic thermostat

Create helper > Generic thermostat: its name (with this run's tag), the temperature sensor it watches, the switch it turns on to heat; Submit through its steps, then Finish.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-generic-thermostat
operations:
  - call:
      surface: web
      module: helpers
      verb: createThermostat
    body:
      helper: $HELPER
      heater: $HEATER
      sensor: $SENSOR
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the thermostat
```
