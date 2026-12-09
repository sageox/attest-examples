---
doc-audience: human
status: validated
aliases:
  verification:
    - "the flow totals should add up to the totals of the energy sources"
---

# Verification: The flows add up

The home's amount is what came from the grid and the sun, and the grid and solar amounts in the flows equal the Totals card's.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-flows-add-up
operations:
  - call:
      surface: web
      module: energy
      verb: flowsShown
    assert:
      - expr: '.data.addsUp == true'
        check: the home used exactly what the grid and the sun gave it
      - expr: '.data.matchesTotals == true'
        check: the flows agree with the totals of the sources
```
