---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the \"{device}\" as an individual device and saves"
---

# Business Action: Add a device by its power sensor

Settings > Dashboards > Energy > Add device: no energy sensor, its power sensor, its display name, Save. Home Assistant's answer is left on screen for the next step.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-add-device-from-power
operations:
  - call:
      surface: web
      module: energy
      verb: addDeviceFromPower
    body:
      device: $DEVICE
    assert:
      - expr: '.data.saved == true'
        check: the device form was saved
```
