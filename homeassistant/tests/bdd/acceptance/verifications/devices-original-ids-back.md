---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{device_name}\" should have its original entity ID again"
---

# Verification: The original entity ID is back

Reads Home Assistant's states: the original entity ID exists again under the original name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-original-ids-back
operations:
  - call:
      surface: web
      module: devices
      verb: originalIdsBack
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.restored == true'
        check: the device is back under its original name and entity ID
```
