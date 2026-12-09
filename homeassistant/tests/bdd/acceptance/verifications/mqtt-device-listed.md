---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the MQTT device \"{device}\" in the devices list"
---

# Verification: The MQTT device is in the devices list

Settings > Devices, searched for the name: exactly one device of that name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-device-listed
operations:
  - call:
      surface: web
      module: mqtt
      verb: deviceListed
    body:
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: the device is listed once
```
