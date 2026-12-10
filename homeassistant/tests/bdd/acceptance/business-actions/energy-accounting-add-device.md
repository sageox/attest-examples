---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the device \"{device}\" to the energy settings"
---

# Business Action: energy-accounting-add-device

Add device: the meter by its name, no upstream device, Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-add-device
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: addDeviceNamed
    body:
      device: $DEVICE
    assert:
      - expr: '.data.saved == true'
        check: the device was saved
```
