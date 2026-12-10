---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the individual devices chart to the pie layout"
---

# Business Action: Show the devices as a pie

The individual devices chart's "Change chart type", until it draws a pie.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-devices-pie
operations:
  - call:
      surface: web
      module: energy
      verb: devicesAsPie
    assert:
      - expr: '.data.pie == true'
        check: the chart is a pie
```
