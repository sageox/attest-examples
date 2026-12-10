---
doc-audience: human
status: validated
aliases:
  fast:
    - "Home Assistant has raised a repair because the sensor group \"{group}\" mixes a temperature with a humidity"
---

# Business Action: A repair for a sensor group that mixes measurements

A sensor group helper (named with a per-run tag) averaging "Outside
Temperature" and "Outside Humidity". Their device classes differ, so Home
Assistant raises a repair it cannot fix itself: one the owner can only ignore.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: repairs-raise-mixed-sensor-group-repair
operations:
  - call:
      surface: web
      module: repairs
      verb: createMixedSensorGroup
    body:
      name: $GROUP
    assert:
      - expr: '.data.created == true'
        check: the sensor group was created
  - call:
      surface: web
      module: repairs
      verb: repairListed
    body:
      kind: "group"
      name: $GROUP
    assert:
      - expr: '.data.listed == true'
        check: Home Assistant raised the repair
```
