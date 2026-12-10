---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see where the energy flowed between the grid, the solar panels and the home"
---

# Verification: Where the energy flowed

The distribution card draws the grid, the solar panels and the home, each with an amount, and the flows between them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-flows
operations:
  - call:
      surface: web
      module: energy
      verb: flowsShown
    assert:
      - expr: '.data.drawn == true'
        check: the grid, the solar panels and the home are drawn with the flows between them
```
