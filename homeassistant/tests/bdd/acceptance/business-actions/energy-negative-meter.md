---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a sensor named \"{meter}\" that the Energy dashboard cannot use yet"
---

# Business Action: A meter the Energy dashboard cannot use yet

Starts from empty energy settings, then makes a Template sensor helper (energy, kWh, total increasing; tagged per run) that reads -5: an energy meter must not read below zero.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-negative-meter
operations:
  - call:
      surface: web
      module: energy
      verb: clearAll
    assert:
      - expr: '.data.cleared == true'
        check: the energy settings start empty
  - call:
      surface: web
      module: energy
      verb: negativeMeter
    body:
      meter: $METER
    assert:
      - expr: '.data.made == true'
        check: Home Assistant made the meter
```
