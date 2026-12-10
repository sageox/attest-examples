---
doc-audience: human
status: validated
aliases:
  verification:
    - "each chart should show the sensor's name and unit"
---

# Verification: Each chart names its sensor and unit

Reads each chart's legend: the sensor's name and its reading with its unit.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-names-and-units
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: historyCharts
    body:
      first: "Outside Temperature"
      second: "Outside Humidity"
    assert:
      - expr: '.data.namesAndUnits == true'
        check: each chart says which sensor it shows, in what unit
```
