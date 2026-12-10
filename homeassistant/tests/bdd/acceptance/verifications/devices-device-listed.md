---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device_name}\" in the devices list"
---

# Verification: A device in the devices list

Reads the devices list as it stands, with any search or filter in place; opens it (searched by the name) only when another page is showing. A renamed device goes by its new per-run name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-device-listed
operations:
  - call:
      surface: web
      module: devices
      verb: deviceListed
    body:
      device: $DEVICE_NAME
      expect: present
    assert:
      - expr: '.data.listed == true'
        check: the device is in the list
```
