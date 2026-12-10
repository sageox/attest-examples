---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the sensor \"{sensor}\" with its statistics"
---

# Business Action: Delete the sensor and its statistics

Settings > Integrations > Template > the sensor > Delete. Statistics it kept
stay behind with no state, so they go the way Tools > Statistics offers: Fix
issue, then Delete.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-delete-statistic-sensor
operations:
  - call:
      surface: web
      module: tools-data
      verb: deleteStatisticSensor
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.deleted == true'
        check: the sensor was deleted
      - expr: '.data.statisticsGone == true'
        check: its statistics are gone too
```
