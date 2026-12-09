---
doc-audience: human
status: validated
aliases:
  fast:
    - "the battery sensor \"{device}\" has dropped off and is unavailable"
---

# Business Action: A battery sensor that has dropped off

The demo has nothing that drops off, so this run builds one: a Toggle helper ("<device> online", tagged per run, off) and a Template sensor helper (a battery at 80 %, tagged per run) available only while that toggle is on. The sensor is unavailable from the start.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: maintenance-battery-dropped-off
operations:
  - call:
      surface: web
      module: maintenance
      verb: droppedOffBattery
    body:
      device: $DEVICE
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the sensor and its toggle
      - expr: '.data.unavailable == true'
        check: the sensor is unavailable
```
