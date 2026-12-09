---
doc-audience: human
status: validated
aliases:
  primary:
    - "the robot vacuum \"{vacuum}\" reports its battery at {percent} percent"
---

# Business Action: A battery reading for the vacuum

Gives the vacuum's device a battery level, as a vacuum's own integration would:
Settings > Helpers > Template > Sensor (Battery, %), linked to the vacuum's
device. A stand-in an earlier run left there is removed first.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-vacuum-battery
operations:
  - call:
      surface: web
      module: more-info
      verb: vacuumBattery
    body:
      vacuum: $VACUUM
      percent: $PERCENT
    assert:
      - expr: '.data.reported == true'
        check: the vacuum's device reports a battery level
```
