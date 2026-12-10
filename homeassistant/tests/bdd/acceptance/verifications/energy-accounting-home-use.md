---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the home use at {home} kWh with {untracked} kWh untracked, the grid at {grid} kWh and the solar panels at {solar} kWh"
---

# Verification: energy-accounting-home-use

The distribution card shows the meter's value as the home use; the devices legend names what no device explains as untracked.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-home-use
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: homeUse
    body:
      home: $HOME
      untracked: $UNTRACKED
      grid: $GRID
      solar: $SOLAR
    assert:
      - expr: '.data.matches == true'
        check: the home use or the untracked share is not what the meter and devices add up to
```
