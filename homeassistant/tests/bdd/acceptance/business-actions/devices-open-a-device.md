---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the device \"{device_name}\""
---

# Business Action: Open a device

Settings > Devices & services > Devices, then the device's own page, found by the name the list shows for it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-open-a-device
operations:
  - call:
      surface: web
      module: devices
      verb: openDevice
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.opened == true'
        check: the device's page opened
```
