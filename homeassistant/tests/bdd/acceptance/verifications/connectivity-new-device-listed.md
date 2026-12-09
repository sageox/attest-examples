---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the new device \"{device}\" in the devices list"
---

# Verification: The new device is in the devices list

Settings > Devices, searched for the device by name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-new-device-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: deviceListed
    body:
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: the device appears in the devices list
```
