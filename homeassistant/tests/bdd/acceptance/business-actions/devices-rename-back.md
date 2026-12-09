---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the device back to \"{device_name}\" and restores its entity ID"
---

# Business Action: Rename the device back

Puts the scenario's change back for every other scenario: the device name in its settings, then each entity ID in the entity's settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-rename-back
operations:
  - call:
      surface: web
      module: devices
      verb: renameBack
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.renamed == true'
        check: the device has its old name back
      - expr: '.data.restored == true'
        check: the entity ID was set back
```
