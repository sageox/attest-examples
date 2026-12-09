---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the device \"{device_name}\" in the devices list"
---

# Verification: A device left out of the devices list

Reads the devices list as it stands, with its search or filters in place: other devices show, this one does not.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-device-not-listed
operations:
  - call:
      surface: web
      module: devices
      verb: deviceListed
    body:
      device: $DEVICE_NAME
      expect: absent
    assert:
      - expr: '.data.absent == true'
        check: the list shows devices, but not this one
```
