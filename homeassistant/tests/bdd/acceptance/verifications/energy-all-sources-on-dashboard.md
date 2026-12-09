---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the grid, the solar panels, the battery and the gas on the Energy dashboard, with yesterday's energy from the grid, the solar panels and the gas"
---

# Verification: Every source on the dashboard

The Energy dashboard, on yesterday, draws the grid, the solar panels, the battery and the gas, with the seeded amounts for the meters that have a past (12 kWh, 8 kWh, 3.6 m³). The battery's meters were made today and have none yet.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-all-sources-on-dashboard
operations:
  - call:
      surface: web
      module: energy
      verb: allSourcesOnDashboard
    assert:
      - expr: '.data.drawn == true'
        check: the grid, the solar panels, the battery and the gas are all drawn
      - expr: '.data.seededAmounts == true'
        check: the grid, the solar panels and the gas show yesterday's energy
```
