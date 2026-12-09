---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the sensors of the \"{device}\" again"
---

# Business Action: Remove the device's sensors

The energy sensor Home Assistant made and the power sensor this run made are deleted from their settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-remove-device-sensors
operations:
  - call:
      surface: web
      module: energy
      verb: removeDeviceSensors
    body:
      device: $DEVICE
    assert:
      - expr: '.data.removed == true'
        check: both sensors are gone
```
