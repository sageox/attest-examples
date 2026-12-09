---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the device \"{device}\" to \"{name}\""
---

# Business Action: Rename a device

Opens the device's settings in Settings, types the new name and presses Update, keeping the entity IDs if asked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-rename-device
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: renameDevice
    body:
      device: $DEVICE
      name: $NAME
    assert:
      - expr: '.data.renamed == true'
        check: Home Assistant has the new device name
```
