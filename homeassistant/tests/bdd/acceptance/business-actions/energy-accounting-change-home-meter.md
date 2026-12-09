---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} points the home meter at \"{meter}\" instead"
---

# Business Action: energy-accounting-change-home-meter

Edit home meter: choose another sensor, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-change-home-meter
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: changeHomeMeter
    body:
      meter: $METER
    assert:
      - expr: '.data.saved == true'
        check: the home meter was changed
```
