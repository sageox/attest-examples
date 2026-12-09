---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} lets Home Assistant forget the derived power sensor \"{sensor}\" again"
---

# Business Action: energy-accounting-forget-inverted-sensor

Housekeeping: the Inverted option registers a derived power sensor; the entity registry's remove command clears it so the next run starts as this one did.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-forget-inverted-sensor
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: forgetInvertedSensor
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.gone == true'
        check: the derived sensor is still registered
```
