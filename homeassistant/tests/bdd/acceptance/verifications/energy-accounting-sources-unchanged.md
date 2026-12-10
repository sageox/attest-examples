---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the grid still at {grid} kWh and the solar panels at {solar} kWh as measured"
---

# Verification: energy-accounting-sources-unchanged

The grid and solar numbers are the sources' own, whatever the home meter reads.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-sources-unchanged
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: homeUse
    body:
      grid: $GRID
      solar: $SOLAR
    assert:
      - expr: '.data.matches == true'
        check: a home meter changed what the grid or solar panels measured
```
