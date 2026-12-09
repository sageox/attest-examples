---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the removed device \"{device}\" in the devices list"
---

# Verification: The removed device is gone from the devices list

Settings > Devices, searched for the device by name: nothing is found.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-removed-device-not-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: deviceListed
    body:
      device: $DEVICE
      expect: absent
    assert:
      - expr: '.data.absent == true'
        check: the device no longer appears in the devices list
```
