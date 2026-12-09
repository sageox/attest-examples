---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the sensor device to \"{device_name}\""
---

# Business Action: Rename the sensor device

Renames the device from its settings on the device page. If a release asks whether to rename entity IDs too, the driver keeps them, since automations rely on them.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-rename-the-sensor-device
operations:
  - call:
      surface: web
      module: settings
      verb: renameDevice
    body:
      name: $DEVICE_NAME
    assert:
      - expr: '.data.saved == true'
        check: the device page shows the new device name
```
