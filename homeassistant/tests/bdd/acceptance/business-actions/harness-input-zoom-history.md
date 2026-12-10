---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} zooms into the \"{sensor}\" history with the mouse wheel"
---

# Business Action: Zoom a history chart with the mouse wheel

Opens the sensor's history and turns the mouse wheel up over the chart with
Control held, as Home Assistant's charts ask.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-zoom-history
operations:
  - call:
      surface: web
      module: harness-input
      verb: zoomHistory
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.beforeStart == 0'
        check: the chart showed the whole range before zooming
      - expr: '.data.beforeEnd == 100'
        check: the chart showed the whole range before zooming
```
