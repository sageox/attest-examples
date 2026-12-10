---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should no longer find the device \"{device_name}\" in the devices list"
---

# Verification: The device is gone

A fresh devices list, disabled devices included, searched for the name: nothing matches, and the list still shows other devices.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-device-gone
operations:
  - call:
      surface: web
      module: devices
      verb: deviceGone
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.gone == true'
        check: the deleted device is not listed, even among disabled ones
```
