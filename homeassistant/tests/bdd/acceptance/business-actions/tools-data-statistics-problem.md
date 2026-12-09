---
doc-audience: human
status: validated
aliases:
  fast:
    - "the long-term statistics for \"{sensor}\" have a problem"
---

# Business Action: Long-term statistics with a problem

The way it happens at home: a sensor is disabled while its statistics are
kept. A container started minutes ago has no such sensor, so the owner makes
one (a template sensor helper reading 12 °C, named with a per-run tag), waits
for a first reading in its statistics (the recorder compiles every five
minutes, and the five minutes the sensor was made in gets none), then
turns the sensor's Enabled setting off. Tools > Statistics then reports
"There is no state available for this entity".

```yaml runspec=fast
version: 2
source:
  kind: action
  id: tools-data-statistics-problem
operations:
  - call:
      surface: web
      module: tools-data
      verb: makeStatisticSensor
    body:
      sensor: $SENSOR
      kind: temperature
      reading: "12"
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the sensor
  - call:
      surface: web
      module: tools-data
      verb: statisticsCompiled
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.looked == true'
        check: the statistics were looked at for a first reading
  - call:
      surface: web
      module: tools-data
      verb: statisticsCompiled
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.compiled == true'
        check: the recorder kept a first reading of the sensor
  - call:
      surface: web
      module: tools-data
      verb: disableUnderStatistics
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.disabled == true'
        check: the sensor was disabled and no longer reports a state
      - expr: '.data.issueShown == true'
        check: Tools > Statistics reports a problem with its statistics
```
