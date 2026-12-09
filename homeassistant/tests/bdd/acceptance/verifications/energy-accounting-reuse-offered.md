---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be offered to use the existing sensor \"{sensor}\" instead of creating another"
---

# Verification: energy-accounting-reuse-offered

The dialog is titled Use existing energy sensor, says the sensor already calculates the energy from the watts, offers Use sensor and does not offer to create one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-reuse-offered
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: reuseOffered
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.matches == true'
        check: Home Assistant offered to create a duplicate sensor
```
