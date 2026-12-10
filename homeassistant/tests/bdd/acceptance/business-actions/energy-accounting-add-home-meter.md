---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the home meter \"{meter}\" with no display name"
---

# Business Action: energy-accounting-add-home-meter

Home consumption > Add home meter: the sensor only, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-add-home-meter
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: addHomeMeter
    body:
      meter: $METER
    assert:
      - expr: '.data.saved == true'
        check: the home meter was saved
```
