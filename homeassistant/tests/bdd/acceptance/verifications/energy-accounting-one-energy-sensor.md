---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find a single energy sensor \"{device} energy\" and no duplicate"
---

# Verification: energy-accounting-one-energy-sensor

Home Assistant has exactly one sensor with that name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-one-energy-sensor
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: oneEnergySensor
    body:
      device: $DEVICE
    assert:
      - expr: '.data.matches == true'
        check: a duplicate energy sensor was made
```
