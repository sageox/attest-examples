---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see how much energy the home used from \"{grid}\" and produced with \"{solar}\" today"
---

# Verification: Today's totals

The dashboard is on today, its Totals card lists the grid and solar meters with an amount each, and the grid's total is what the usage graph's bars add up to. The totals are noted for the week that follows.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-today-totals
operations:
  - call:
      surface: web
      module: energy
      verb: totalsShown
    body:
      grid: $GRID
      solar: $SOLAR
      period: today
    assert:
      - expr: '.data.inPeriod == true'
        check: the dashboard shows today
      - expr: '.data.consistent == true'
        check: the totals are shown and match the day's bars
```
