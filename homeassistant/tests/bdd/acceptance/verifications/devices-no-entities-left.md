---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see any entity of the device \"{device_name}\" in the entities list"
---

# Verification: The device's entities went with it

A fresh entities list, every status shown, searched for the device's name: none of its entities is left.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-no-entities-left
operations:
  - call:
      surface: web
      module: devices
      verb: noEntitiesLeft
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.none == true'
        check: no entity of the deleted device is left behind
```
