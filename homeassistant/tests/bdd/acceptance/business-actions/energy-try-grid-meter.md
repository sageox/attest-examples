---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to add \"{meter}\" as the grid consumption"
---

# Business Action: Add the meter as the grid

Settings > Dashboards > Energy > Add grid connection with the meter, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-try-grid-meter
operations:
  - call:
      surface: web
      module: energy
      verb: addGridMeter
    body:
      meter: $METER
    assert:
      - expr: '.data.saved == true'
        check: the grid connection form was saved
```
