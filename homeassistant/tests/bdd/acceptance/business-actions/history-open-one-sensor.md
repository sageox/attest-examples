---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the history of \"{sensor}\" for the past day"
---

# Business Action: Open the past day of one sensor

Opens History at a link to the sensor over the last 24 hours, as a bookmark or a shared link does, and waits for its chart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-open-one-sensor
operations:
  - call:
      surface: web
      module: history
      verb: openOne
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.drawn == true'
        check: History drew the sensor's chart
```
