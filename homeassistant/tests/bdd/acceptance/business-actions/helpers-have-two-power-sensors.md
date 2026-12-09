---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has two power sensors, \"{first}\" reading {first_watts} W and \"{second}\" reading {second_watts} W"
---

# Business Action: Two power sensors of its own

Two template sensors (Helpers > Create helper > Template > Sensor) with a fixed reading, device class Power and unit W. Names carry a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-two-power-sensors
operations:
  - call:
      surface: web
      module: helpers
      verb: havePowerSensors
    body:
      first: $FIRST
      firstWatts: $FIRST_WATTS
      second: $SECOND
      secondWatts: $SECOND_WATTS
    assert:
      - expr: '.data.created == true'
        check: both sensors report their watts
```
