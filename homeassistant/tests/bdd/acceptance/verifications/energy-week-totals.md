---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the totals of \"{grid}\" and \"{solar}\" for this week"
---

# Verification: This week's totals

The dashboard is on this week, and its totals are today's plus a whole seeded day (12 kWh grid, 8 kWh solar) for every earlier day of the week.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-week-totals
operations:
  - call:
      surface: web
      module: energy
      verb: totalsShown
    body:
      grid: $GRID
      solar: $SOLAR
      period: this week
    assert:
      - expr: '.data.inPeriod == true'
        check: the dashboard shows this week
  - call:
      surface: web
      module: energy
      verb: weekTotals
    body:
      grid: $GRID
      solar: $SOLAR
    assert:
      - expr: '.data.matches == true'
        check: the week adds up its days, today included
```
