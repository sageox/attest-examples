---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the device \"{device}\" from the energy settings"
---

# Business Action: energy-accounting-remove-device

The delete button of the device row, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-remove-device
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: removeDeviceRow
    body:
      device: $DEVICE
    assert:
      - expr: '.data.removed == true'
        check: the device was removed
```
