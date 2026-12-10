---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a chart for \"{first}\" and one for \"{second}\" on the dashboard \"{title}\""
---

# Verification: A chart per sensor

Reads the history graph: one chart per sensor (they measure different things), each with a legend naming its sensor.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-two-charts
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: historyCharts
    body:
      first: $FIRST
      second: $SECOND
      title: $TITLE
    assert:
      - expr: '.data.separate == true'
        check: each sensor gets its own chart
```
