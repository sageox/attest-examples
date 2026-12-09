---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device_name}\" marked as disabled in the devices list"
---

# Verification: The device is listed as disabled

The devices list hides disabled devices; with its Status filter showing them, the device is listed, and Home Assistant holds it as disabled by the user.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-marked-disabled
operations:
  - call:
      surface: web
      module: devices
      verb: markedDisabled
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.hiddenByDefault == true'
        check: the plain devices list no longer shows it
      - expr: '.data.listedAsDisabled == true'
        check: the list of disabled devices does
```
