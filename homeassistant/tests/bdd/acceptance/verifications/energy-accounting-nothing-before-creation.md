---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that \"{device}\" is credited with nothing for yesterday, before its sensor existed"
---

# Verification: energy-accounting-nothing-before-creation

The devices legend credits the device 0 kWh for a day before its energy sensor was made: counting starts at creation.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-accounting-nothing-before-creation
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: nothingBeforeCreation
    body:
      device: $DEVICE
    assert:
      - expr: '.data.matches == true'
        check: the new sensor claimed use from before it existed
```
