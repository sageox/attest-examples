---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the helpers this scenario made"
---

# Business Action: Delete the helpers the scenario made

Deletes each helper this scenario made from its own settings, the thermostat and the light first since they lean on the switches and the sensor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-delete-what-was-made
operations:
  - call:
      surface: web
      module: helpers
      verb: deleteMade
    assert:
      - expr: '.data.allGone == true'
        check: every helper the scenario made was deleted
```
