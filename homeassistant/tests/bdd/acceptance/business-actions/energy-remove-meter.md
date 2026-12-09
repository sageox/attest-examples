---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the sensor \"{meter}\" again"
---

# Business Action: Remove the meter

The Template sensor this run made is deleted from its settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-remove-meter
operations:
  - call:
      surface: web
      module: energy
      verb: removeMeter
    body:
      meter: $METER
    assert:
      - expr: '.data.removed == true'
        check: the meter is gone
```
