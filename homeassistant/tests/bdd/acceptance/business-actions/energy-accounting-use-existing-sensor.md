---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} uses the existing sensor"
---

# Business Action: energy-accounting-use-existing-sensor

Use sensor.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-use-existing-sensor
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: acceptReuse
    assert:
      - expr: '.data.accepted == true'
        check: the solar panels were saved with the existing sensor
```
