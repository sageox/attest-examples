---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the totals of \"{grid}\" and \"{solar}\" for exactly that range"
    - "the Energy dashboard should still show the totals of \"{grid}\" and \"{solar}\" for that range after {persona} comes back"
---

# Verification: The totals of exactly the picked days

The dashboard is on the picked days, and its totals are three whole seeded days: 36 kWh from the grid, 24 kWh of solar.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-range-totals
operations:
  - call:
      surface: web
      module: energy
      verb: rangeTotals
    body:
      grid: $GRID
      solar: $SOLAR
    assert:
      - expr: '.data.samePeriod == true'
        check: the dashboard shows the picked days
      - expr: '.data.exact == true'
        check: the totals are exactly those days'
```
