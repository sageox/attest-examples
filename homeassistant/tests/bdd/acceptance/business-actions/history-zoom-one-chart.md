---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} zooms in on one chart with the mouse wheel"
---

# Business Action: Zoom in on one chart

Holds Control and turns the mouse wheel up over the first chart (HA's charts zoom only with Control, or a pinch).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-zoom-one-chart
operations:
  - call:
      surface: web
      module: history
      verb: zoomOneChart
    assert:
      - expr: '.data.zoomed == true'
        check: the chart zoomed in
```
