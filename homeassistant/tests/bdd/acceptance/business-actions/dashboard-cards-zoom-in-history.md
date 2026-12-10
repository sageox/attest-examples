---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} zooms into one of the charts of the sensors \"{first}\" and \"{second}\" in History"
---

# Business Action: Zoom into a chart in History

Opens History for both sensors and turns the mouse wheel over the first chart with Control held.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-zoom-in-history
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: zoomInHistory
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.charts == 2'
        check: History drew a chart per sensor
```
