---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the device \"{device_name}\""
---

# Business Action: Delete a device

The device's page > Delete, then the confirmation.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-delete
operations:
  - call:
      surface: web
      module: devices
      verb: deleteDevice
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.deleted == true'
        check: Home Assistant removed the device
```
