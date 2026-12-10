---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the solar production from the same watt sensor as the device \"{device}\""
---

# Business Action: energy-accounting-solar-from-device-power

Add solar production: only its power sensor, the one the device uses, Save. Home Assistant's answer is left on screen.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-solar-from-device-power
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: addSolarFromPower
    body:
      device: $DEVICE
    assert:
      - expr: '.data.saved == true'
        check: the solar form was saved
```
