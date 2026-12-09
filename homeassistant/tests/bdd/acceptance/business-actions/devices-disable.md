---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the device \"{device_name}\""
---

# Business Action: Disable a device

The device's page > its settings (pencil) > the Enabled switch off > Update. When the device is its integration's last, Home Assistant asks whether to disable the whole integration too: No.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-disable
operations:
  - call:
      surface: web
      module: devices
      verb: disableDevice
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.disabled == true'
        check: the device page says the device is disabled
```
