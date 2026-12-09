---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} applies the chosen format to the existing entity IDs of the device \"{device_name}\""
---

# Business Action: Recreate the IDs from the entities list

The entities list, searched for the device, selection mode, the device's entities ticked, Action > Recreate entity IDs. Stops at Home Assistant's dialog listing the changes.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: entity-id-format-apply-to-device
operations:
  - call:
      surface: web
      module: entity-id-format
      verb: applyToDevice
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.asked == true'
        check: Home Assistant showed the changes it proposes
```
