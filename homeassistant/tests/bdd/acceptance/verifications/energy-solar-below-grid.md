---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the solar the home used drawn below the energy taken from the grid"
---

# Verification: Used solar stacks below grid energy

The usage graph stacks each hour's bar in the order of its series: the solar the home used comes before (below) the energy from the grid, in hours that have both.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-solar-below-grid
operations:
  - call:
      surface: web
      module: energy
      verb: solarBelowGrid
    assert:
      - expr: '.data.below == true'
        check: the used solar is drawn below the grid energy (frontend#53197)
```
