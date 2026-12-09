---
doc-audience: human
status: validated
aliases:
  fast:
    - "the device \"{device}\" only reports power"
---

# Business Action: A device that only reports power

Starts from empty energy settings, then makes a Template sensor helper (power, W, measurement; tagged per run) for the device: it reports watts, never kilowatt-hours.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: energy-power-only-device
operations:
  - call:
      surface: web
      module: energy
      verb: clearAll
    assert:
      - expr: '.data.cleared == true'
        check: the energy settings start empty
  - call:
      surface: web
      module: energy
      verb: powerOnlyDevice
    body:
      device: $DEVICE
    assert:
      - expr: '.data.made == true'
        check: Home Assistant made the power sensor
```
