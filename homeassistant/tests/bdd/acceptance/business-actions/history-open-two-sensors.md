---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the history of \"{first}\" and \"{second}\" for the past day"
---

# Business Action: Open the past day of two sensors

Opens History at a link to both sensors over the last 24 hours, the way a bookmark or a shared link does, and waits for both charts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-open-two-sensors
operations:
  - call:
      surface: web
      module: history
      verb: openTwo
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.drawn == true'
        check: History drew a chart for each sensor
```
