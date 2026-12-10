---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} fixes \"{meter}\" as the message explains"
---

# Business Action: Fix the meter

The meter's settings > Template options: a reading above zero, Submit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-fix-meter
operations:
  - call:
      surface: web
      module: energy
      verb: fixMeter
    body:
      meter: $METER
    assert:
      - expr: '.data.fixed == true'
        check: the meter reads above zero
```
