---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the device \"{device_name}\" to \"{new_name}\" in its device settings"
---

# Business Action: Rename a device

Device page > settings > Name > Update. The new name carries a per-run tag; the original name and entity IDs are remembered so the scenario can put them back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-rename
operations:
  - call:
      surface: web
      module: devices
      verb: renameDevice
    body:
      device: $DEVICE_NAME
      to: $NEW_NAME
    assert:
      - expr: '.data.renamed == true'
        check: the device page shows the new name
```
