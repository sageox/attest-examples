---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has the demo carbon dioxide sensor, which also reports its battery"
---

# Business Action: Find the air sensor

Picks the demo carbon dioxide sensor, a device with a main reading and a battery reading. Only the naming scenario renames it, so concurrent scenarios never see its names change.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: settings-find-the-air-sensor
operations:
  - call:
      surface: web
      module: settings
      verb: findAirSensor
    assert:
      - expr: '.data.found == true'
        check: the demo carbon dioxide sensor is in the device list
```
