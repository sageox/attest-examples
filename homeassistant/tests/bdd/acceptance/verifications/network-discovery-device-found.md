---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device}\" among what was found on the network"
---

# Verification: The device was found

The open browser lists the device, by its name or its hostname.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-discovery-device-found
operations:
  - call:
      surface: web
      module: network-discovery
      verb: deviceFound
    body:
      device: $DEVICE
    assert:
      - expr: '.data.found == true'
        check: the device is among what Home Assistant found
```
