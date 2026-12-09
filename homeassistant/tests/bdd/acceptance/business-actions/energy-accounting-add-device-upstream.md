---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the device \"{device}\" to the energy settings with \"{upstream}\" as its upstream device"
---

# Business Action: energy-accounting-add-device-upstream

Add device: the meter by its name, the upstream device from the list of devices already added, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-add-device-upstream
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: addDeviceNamed
    body:
      device: $DEVICE
      upstream: $UPSTREAM
    assert:
      - expr: '.data.saved == true'
        check: the device was saved with its upstream device
```
